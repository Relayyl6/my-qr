// app/api/mcp/route.ts — Authenticated Remote Streamable HTTP JSON-RPC 2.0 MCP Server
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { evaluateQrScannability } from '@/lib/qr/scannability';
import { formatShortUrl, generateBase62Code } from '@/lib/short-url';
import { isReservedRootSlug } from '@/lib/short-url-reserved';
import { LOOKS_CATALOG } from '@/lib/looks/catalog';
import { APP_URL } from '@/lib/config';
import { emitWebhookEventAsync } from '@/lib/webhooks/dispatch';
import {
  buildQrImageUrls,
  DEFAULT_STORED_QR_STYLE,
  evaluateStoredQrScannability,
  parseQrStyleInput,
  readStoredQrStyle,
  serializeQrStyle,
  validateQrStyleForTier,
} from '@/lib/qr/apiStyle';

export const dynamic = 'force-dynamic';

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const SUPPORTED_PROTOCOL_VERSIONS = new Set(['2025-03-26', '2024-11-05']);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, MCP-Protocol-Version, Mcp-Session-Id',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, MCP-Protocol-Version',
};

const MCP_TOOLS = [
  {
    name: 'validate_url',
    description: 'Validate and normalize a destination URL for DynamicQR links.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: { type: 'object', required: ['url'], properties: { url: { type: 'string' } } },
  },
  {
    name: 'evaluate_qr_scannability',
    description: 'Compute contrast ratio and scannability score for a QR style.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['fgHex', 'bgHex', 'quietZoneModules', 'logoCoveragePct', 'errorCorrection'],
      properties: {
        fgHex: { type: 'string' },
        bgHex: { type: 'string' },
        quietZoneModules: { type: 'number' },
        logoCoveragePct: { type: 'number' },
        errorCorrection: { type: 'string', enum: ['L', 'M', 'Q', 'H'] },
      },
    },
  },
  {
    name: 'list_looks',
    description: 'List all 18 publish-time Looks available for storefronts and vCards.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: { type: 'object', properties: { target: { type: 'string', enum: ['storefront', 'vcard'] } } },
  },
  {
    name: 'list_links',
    description: 'List active QR links in the authenticated workspace.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: { type: 'object', properties: { limit: { type: 'number', minimum: 1, maximum: 50 } } },
  },
  {
    name: 'get_link',
    description: 'Fetch a single QR link by ID in the authenticated workspace.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
  },
  {
    name: 'create_link',
    description: 'Create a new dynamic short link with optional QR color/shape styling and get embeddable PNG/SVG/PDF QR image URLs (counts against your daily workspace write limit).',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    inputSchema: {
      type: 'object',
      required: ['destination'],
      properties: {
        destination: { type: 'string' },
        title: { type: 'string' },
        preset: { type: 'string', description: 'Optional studio preset ID (e.g. emerald-editorial, ocean-gradient, midnight-gold, sunset-pop, minimal-pill, cafeteria-menu, print-badge).' },
        auto_fix: { type: 'boolean', description: 'Automatically repair low contrast, quiet zone, or excessive logo coverage so the QR always scans reliably.' },
        qr_style: {
          type: 'object',
          description: 'Optional QR customization: fg, bg, eye_frame_color, eye_ball_color, gradient ([hex1, hex2]), gradient_type (linear|radial), gradient_angle (0-360), dot_shape, eye_frame, eye_ball, frame ({ style, label, color, text_color, bg_color }), ecc (L|M|Q|H), margin_modules (0-12), logo_size_pct (0-40), logo_url, logo_crop (square|rounded|circle), logo_padding_pct (0-25), logo_bg_color, corner_radius_pct (0-25), border_color, border_width_pct (0-6), show_short_url.',
        },
      },
    },
  },
  {
    name: 'update_link',
    description: 'Update an existing link destination, title, preset, or qr_style (counts against your daily workspace write limit).',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'string' },
        destination: { type: 'string' },
        title: { type: 'string' },
        preset: { type: 'string' },
        auto_fix: { type: 'boolean' },
        qr_style: {
          type: ['object', 'null'],
          description: 'Optional QR style overrides (fg, bg, gradient, gradient_type, gradient_angle, eye_frame_color, eye_ball_color, dot_shape, eye_frame, eye_ball, frame, ecc, margin_modules, logo_size_pct, logo_url, logo_crop, logo_padding_pct, logo_bg_color, corner_radius_pct, border_color, border_width_pct, show_short_url) or null to reset.',
        },
      },
    },
  },
  {
    name: 'get_usage',
    description: 'Check current workspace plan limits, link usage, and today’s MCP write quota.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: { type: 'object', properties: {} },
  },
];

function toolSuccess(id: string | number | null, payload: unknown) {
  return {
    jsonrpc: '2.0',
    id,
    result: {
      content: [{ type: 'text', text: JSON.stringify(payload) }],
    },
  };
}

function toolError(id: string | number | null, code: string, message: string) {
  return {
    jsonrpc: '2.0',
    id,
    result: {
      isError: true,
      content: [{ type: 'text', text: JSON.stringify({ code, message }) }],
    },
  };
}

async function consumeMcpWriteQuota(
  workspaceId: string,
  tier: keyof typeof ENTITLEMENTS
): Promise<{ allowed: boolean; limit: number; used: number; dayKey: string }> {
  const limit = ENTITLEMENTS[tier]?.mcp_writes_per_day ?? 5;
  const dayKey = new Date().toISOString().slice(0, 10);

  await prisma.mcpDailyWriteCounter.upsert({
    where: { workspaceId_dayKey: { workspaceId, dayKey } },
    create: { workspaceId, dayKey, writeCount: 0 },
    update: {},
  });

  // Atomic conditional increment so concurrent calls cannot bypass daily cap
  const inc = await prisma.mcpDailyWriteCounter.updateMany({
    where: { workspaceId, dayKey, writeCount: { lt: limit } },
    data: { writeCount: { increment: 1 } },
  });

  const current = await prisma.mcpDailyWriteCounter.findUnique({
    where: { workspaceId_dayKey: { workspaceId, dayKey } },
    select: { writeCount: true },
  });
  const used = current?.writeCount ?? limit;

  return { allowed: inc.count > 0, limit, used, dayKey };
}

async function refundMcpWriteQuota(workspaceId: string, dayKey: string): Promise<void> {
  await prisma.mcpDailyWriteCounter
    .updateMany({
      where: { workspaceId, dayKey, writeCount: { gt: 0 } },
      data: { writeCount: { decrement: 1 } },
    })
    .catch(() => {});
}

async function allocateUniqueShortCode(): Promise<string> {
  for (let i = 0; i < 10; i += 1) {
    const len = i < 7 ? 5 : 7;
    const candidate = generateBase62Code(len);
    if (isReservedRootSlug(candidate)) continue;
    const [clash, aliasClash] = await Promise.all([
      prisma.qrLink.findFirst({ where: { slugFold: candidate.toLowerCase() }, select: { id: true } }),
      prisma.linkAlias.findUnique({ where: { slugFold: candidate.toLowerCase() }, select: { id: true } }),
    ]);
    if (!clash && !aliasClash) return candidate;
  }
  return generateBase62Code(8);
}

async function handleSingleMessage(
  req: NextRequest,
  body: JsonRpcRequest
): Promise<{ status: number; payload: unknown | null }> {
  if (!body || typeof body !== 'object' || Array.isArray(body) || body.jsonrpc !== '2.0' || typeof body.method !== 'string' || !body.method) {
    return {
      status: 400,
      payload: {
        jsonrpc: '2.0',
        id: (body as JsonRpcRequest)?.id ?? null,
        error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' },
      },
    };
  }

  const hasId = Object.prototype.hasOwnProperty.call(body, 'id') && body.id !== undefined;
  const id = body.id ?? null;

  // JSON-RPC notifications (no `id`) must return 202 Accepted with no body
  if (!hasId) {
    return { status: 202, payload: null };
  }

  if (body.method === 'ping') {
    return { status: 200, payload: { jsonrpc: '2.0', id, result: {} } };
  }

  if (body.method === 'initialize') {
    const requestedVersion =
      typeof body.params?.protocolVersion === 'string' ? body.params.protocolVersion : '2025-03-26';
    const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requestedVersion)
      ? requestedVersion
      : '2025-03-26';
    return {
      status: 200,
      payload: {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion,
          serverInfo: { name: 'dynamicqr-mcp', version: '1.3.0' },
          capabilities: { tools: {} },
        },
      },
    };
  }

  if (body.method === 'tools/list') {
    return {
      status: 200,
      payload: {
        jsonrpc: '2.0',
        id,
        result: { tools: MCP_TOOLS },
      },
    };
  }

  if (body.method === 'tools/call') {
    const name = String(body.params?.name || '');
    const args = (body.params?.arguments && typeof body.params.arguments === 'object'
      ? body.params.arguments
      : {}) as Record<string, unknown>;

    // Public utility tools (read-only, zero tenant data)
    if (name === 'validate_url') {
      const result = validateDestinationUrl(String(args.url || ''));
      return { status: 200, payload: toolSuccess(id, result) };
    }
    if (name === 'evaluate_qr_scannability') {
      const hexRe = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
      const rawFg = args.fgHex === undefined ? '#11140F' : String(args.fgHex).trim();
      const rawBg = args.bgHex === undefined ? '#FFFFFF' : String(args.bgHex).trim();
      if (!hexRe.test(rawFg) || !hexRe.test(rawBg)) {
        return { status: 200, payload: toolError(id, 'validation_error', 'fgHex and bgHex must be valid 3- or 6-digit hex colors.') };
      }
      const quietZoneModules = Number(args.quietZoneModules ?? 4);
      const logoCoveragePct = Number(args.logoCoveragePct ?? 0);
      if (!Number.isFinite(quietZoneModules) || quietZoneModules < 0 || quietZoneModules > 20) {
        return { status: 200, payload: toolError(id, 'validation_error', 'quietZoneModules must be a number between 0 and 20.') };
      }
      if (!Number.isFinite(logoCoveragePct) || logoCoveragePct < 0 || logoCoveragePct > 100) {
        return { status: 200, payload: toolError(id, 'validation_error', 'logoCoveragePct must be a number between 0 and 100.') };
      }
      const result = evaluateQrScannability({
        fgHex: rawFg.startsWith('#') ? rawFg : `#${rawFg}`,
        bgHex: rawBg.startsWith('#') ? rawBg : `#${rawBg}`,
        quietZoneModules,
        logoCoveragePct,
        errorCorrection: (['L', 'M', 'Q', 'H'].includes(String(args.errorCorrection))
          ? String(args.errorCorrection)
          : 'M') as 'L' | 'M' | 'Q' | 'H',
      });
      return { status: 200, payload: toolSuccess(id, result) };
    }
    if (name === 'list_looks') {
      const target = args.target === 'storefront' || args.target === 'vcard' ? args.target : null;
      const items = (target ? LOOKS_CATALOG.filter((l) => l.target === target) : LOOKS_CATALOG).map(
        ({ minTier: _minTier, ...look }) => look
      );
      return { status: 200, payload: toolSuccess(id, items) };
    }

    // Authenticated workspace tools
    const isWrite = name === 'create_link' || name === 'update_link';
    let auth = await resolveV1Auth(req, isWrite ? 'links:write' : 'links:read');
    if (!auth.ok && name === 'get_usage' && auth.status === 403) {
      // Allow analytics:read-only keys to call get_usage just like REST GET /api/v1/usage
      auth = await resolveV1Auth(req, 'analytics:read');
    }
    if (!auth.ok) {
      return {
        status: auth.status,
        payload: {
          jsonrpc: '2.0',
          id,
          error: { code: -32001, message: auth.detail },
        },
      };
    }

    if (name === 'list_links') {
      const rawLimit = Number(args.limit ?? 20);
      const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, Math.floor(rawLimit))) : 20;
      const links = await prisma.qrLink.findMany({
        where: { userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: { id: true, label: true, shortCode: true, destinationUrl: true, scanCount: true, version: true, qrStyle: true },
      });
      return {
        status: 200,
        payload: toolSuccess(
          id,
          links.map((l) => {
            const shortUrl = formatShortUrl({ code: l.shortCode }, { domain: APP_URL });
            const qrUrls = buildQrImageUrls({ origin: APP_URL, linkId: l.id, shortCode: l.shortCode, version: l.version });
            return {
              id: l.id,
              title: l.label,
              short_url: shortUrl,
              destination: l.destinationUrl,
              qr: { payload: shortUrl, ...qrUrls, style: serializeQrStyle(l.qrStyle) },
              scans: l.scanCount,
            };
          })
        ),
      };
    }

    if (name === 'get_link') {
      const link = await prisma.qrLink.findFirst({
        where: {
          id: typeof args.id === 'string' ? args.id : '',
          userId: auth.actor.workspaceOwnerId,
          environment: auth.actor.environment,
          isArchived: false,
        },
        select: {
          id: true,
          label: true,
          shortCode: true,
          destinationUrl: true,
          scanCount: true,
          published: true,
          version: true,
          qrStyle: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      if (!link) {
        return { status: 200, payload: toolError(id, 'not_found', 'Link not found in this workspace environment.') };
      }
      const shortUrl = formatShortUrl({ code: link.shortCode }, { domain: APP_URL });
      const qrUrls = buildQrImageUrls({ origin: APP_URL, linkId: link.id, shortCode: link.shortCode, version: link.version });
      return {
        status: 200,
        payload: toolSuccess(id, {
          id: link.id,
          title: link.label,
          code: link.shortCode,
          short_url: shortUrl,
          destination: link.destinationUrl,
          qr: { payload: shortUrl, ...qrUrls, style: serializeQrStyle(link.qrStyle) },
          scans: link.scanCount,
          status: link.published ? 'active' : 'paused',
          version: link.version,
          created_at: link.createdAt.toISOString(),
          updated_at: link.updatedAt.toISOString(),
        }),
      };
    }

    if (name === 'get_usage') {
      const dayKey = new Date().toISOString().slice(0, 10);
      const ent = ENTITLEMENTS[auth.actor.tier];
      const [linksCount, counter, wsBudget] = await Promise.all([
        prisma.qrLink.count({
          where: { userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
        }),
        prisma.mcpDailyWriteCounter
          .findUnique({
            where: { workspaceId_dayKey: { workspaceId: auth.actor.workspaceId, dayKey } },
            select: { writeCount: true },
          })
          .catch(() => null),
        prisma.workspaceAiBudget
          .findUnique({
            where: { workspaceId: auth.actor.workspaceId },
            select: { monthlyLimitCents: true, usedCents: true },
          })
          .catch(() => null),
      ]);
      const writeLimit = ent?.mcp_writes_per_day ?? 5;
      const writesUsed = counter?.writeCount ?? 0;
      const entBudgetUsd = Number(((ent?.ai_credits_monthly_cents ?? 0) / 100).toFixed(2));
      const aiLimitUsd = wsBudget
        ? Number(Math.max(wsBudget.monthlyLimitCents / 100, entBudgetUsd).toFixed(2))
        : entBudgetUsd;
      const aiUsedUsd = wsBudget ? Number((Number(wsBudget.usedCents) / 100).toFixed(4)) : 0;

      return {
        status: 200,
        payload: toolSuccess(id, {
          tier: auth.actor.tier,
          environment: auth.actor.environment,
          links_used: linksCount,
          links_limit: ent?.links_total === undefined ? 5 : ent.links_total,
          mcp_writes_per_day: writeLimit,
          mcp_writes_used_today: writesUsed,
          mcp_writes_remaining: Math.max(0, writeLimit - writesUsed),
          ai_budget_monthly: {
            used_usd: aiUsedUsd,
            limit_usd: aiLimitUsd,
            remaining_usd: Number(Math.max(0, aiLimitUsd - aiUsedUsd).toFixed(4)),
          },
        }),
      };
    }

    if (name === 'create_link') {
      const check = validateDestinationUrl(typeof args.destination === 'string' ? args.destination : '');
      if (!check.ok) {
        return { status: 200, payload: toolError(id, 'invalid_request', check.message) };
      }
      const hasStyleArg = Boolean(args.preset || (args.qr_style !== undefined && args.qr_style !== null));
      let validatedStyle = DEFAULT_STORED_QR_STYLE;
      let scanCheck = evaluateStoredQrScannability(validatedStyle);
      if (hasStyleArg) {
        const parsedStyle = parseQrStyleInput(args.qr_style, undefined, typeof args.preset === 'string' ? args.preset : undefined);
        if (!parsedStyle.ok) {
          return { status: 200, payload: toolError(id, parsedStyle.code, parsedStyle.detail) };
        }
        const checkedStyle = validateQrStyleForTier({
          style: parsedStyle.style,
          tier: auth.actor.tier,
          autoFix: Boolean(args.auto_fix),
        });
        if (!checkedStyle.ok) {
          return { status: 200, payload: toolError(id, checkedStyle.code, checkedStyle.detail) };
        }
        validatedStyle = checkedStyle.style;
        scanCheck = checkedStyle.scanCheck;
      }
      const maxLinks = ENTITLEMENTS[auth.actor.tier]?.links_total;
      if (maxLinks !== null && maxLinks !== undefined && auth.actor.environment === 'live') {
        const currentCount = await prisma.qrLink.count({
          where: { userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
        });
        if (currentCount >= maxLinks) {
          return {
            status: 200,
            payload: toolError(
              id,
              'limit_reached',
              `Plan link limit reached (${currentCount}/${maxLinks}). Upgrade to create more links.`
            ),
          };
        }
      }
      const quota = await consumeMcpWriteQuota(auth.actor.workspaceId, auth.actor.tier);
      if (!quota.allowed) {
        return {
          status: 200,
          payload: toolError(
            id,
            'rate_limited',
            `Daily MCP write cap reached (${quota.used}/${quota.limit}). Resets at 00:00 UTC.`
          ),
        };
      }

      const cleanTitle = typeof args.title === 'string' && args.title.trim() ? args.title.trim().slice(0, 80) : null;
      let created: { id: string; shortCode: string; destinationUrl: string; label: string | null; version: number } | null = null;
      try {
        for (let attempt = 0; attempt < 3; attempt += 1) {
          const code = await allocateUniqueShortCode();
          try {
            created = await prisma.qrLink.create({
              data: {
                shortCode: code,
                slugFold: code.toLowerCase(),
                environment: auth.actor.environment,
                rootAllowed: true,
                qrPayloadKind: 'root',
                destinationUrl: check.url,
                label: cleanTitle || code,
                userId: auth.actor.workspaceOwnerId,
                published: true,
                ...(hasStyleArg ? { qrStyle: validatedStyle as any } : {}),
              },
              select: { id: true, shortCode: true, destinationUrl: true, label: true, version: true },
            });
            break;
          } catch (err: any) {
            if (err?.code === 'P2002' && attempt < 2) continue;
            throw err;
          }
        }
      } catch (err) {
        await refundMcpWriteQuota(auth.actor.workspaceId, quota.dayKey);
        throw err;
      }

      if (!created) {
        await refundMcpWriteQuota(auth.actor.workspaceId, quota.dayKey);
        return { status: 200, payload: toolError(id, 'conflict', 'Could not allocate a unique short code. Retry.') };
      }

      if (auth.actor.environment === 'live') {
        emitWebhookEventAsync({
          workspaceId: auth.actor.workspaceId,
          eventType: 'link.created',
          payload: { id: created.id, short_code: created.shortCode, destination: created.destinationUrl, source: 'mcp' },
        });
      }
      const shortUrl = formatShortUrl({ code: created.shortCode }, { domain: APP_URL });
      const qrUrls = buildQrImageUrls({ origin: APP_URL, linkId: created.id, shortCode: created.shortCode, version: created.version });
      return {
        status: 200,
        payload: toolSuccess(id, {
          id: created.id,
          title: created.label,
          short_url: shortUrl,
          destination: created.destinationUrl,
          qr: {
            payload: shortUrl,
            ...qrUrls,
            style: serializeQrStyle(validatedStyle),
            scan_check: {
              decodes: scanCheck.grade !== 'risky',
              score: scanCheck.score,
              grade: scanCheck.grade,
              contrast_ratio: scanCheck.contrastRatio,
              issues: scanCheck.issues,
            },
          },
        }),
      };
    }

    if (name === 'update_link') {
      const existing = await prisma.qrLink.findFirst({
        where: {
          id: typeof args.id === 'string' ? args.id : '',
          userId: auth.actor.workspaceOwnerId,
          environment: auth.actor.environment,
          isArchived: false,
        },
      });
      if (!existing) {
        return { status: 200, payload: toolError(id, 'not_found', 'Link not found in this workspace environment.') };
      }
      const data: { destinationUrl?: string; label?: string; qrStyle?: any; version?: { increment: number } } = {};
      if (args.destination !== undefined) {
        const check = validateDestinationUrl(typeof args.destination === 'string' ? args.destination : '');
        if (!check.ok) {
          return { status: 200, payload: toolError(id, 'invalid_request', check.message) };
        }
        data.destinationUrl = check.url;
      }
      if (args.title !== undefined) {
        if (typeof args.title !== 'string' || !args.title.trim()) {
          return { status: 200, payload: toolError(id, 'validation_error', 'title must be a non-empty string.') };
        }
        data.label = args.title.trim().slice(0, 80);
      }
      const nonEmptyPreset = typeof args.preset === 'string' && args.preset.trim().length > 0 ? args.preset.trim() : undefined;
      if ('qr_style' in args || nonEmptyPreset) {
        if (args.qr_style === null && !nonEmptyPreset) {
          data.qrStyle = null;
        } else {
          const parsedStyle = parseQrStyleInput(
            args.qr_style,
            existing.qrStyle,
            nonEmptyPreset
          );
          if (!parsedStyle.ok) {
            return { status: 200, payload: toolError(id, parsedStyle.code, parsedStyle.detail) };
          }
          const checkedStyle = validateQrStyleForTier({
            style: parsedStyle.style,
            tier: auth.actor.tier,
            autoFix: Boolean(args.auto_fix),
          });
          if (!checkedStyle.ok) {
            return { status: 200, payload: toolError(id, checkedStyle.code, checkedStyle.detail) };
          }
          data.qrStyle = checkedStyle.style;
        }
      }
      if (Object.keys(data).length === 0) {
        return { status: 200, payload: toolError(id, 'validation_error', 'Provide destination, title, or qr_style to update.') };
      }
      data.version = { increment: 1 };
      const quota = await consumeMcpWriteQuota(auth.actor.workspaceId, auth.actor.tier);
      if (!quota.allowed) {
        return {
          status: 200,
          payload: toolError(
            id,
            'rate_limited',
            `Daily MCP write cap reached (${quota.used}/${quota.limit}). Resets at 00:00 UTC.`
          ),
        };
      }
      let updatedCount = 0;
      try {
        const res = await prisma.qrLink.updateMany({
          where: {
            id: existing.id,
            userId: auth.actor.workspaceOwnerId,
            environment: auth.actor.environment,
            isArchived: false,
            version: existing.version,
          },
          data,
        });
        updatedCount = res.count;
      } catch (err) {
        await refundMcpWriteQuota(auth.actor.workspaceId, quota.dayKey);
        throw err;
      }
      if (updatedCount === 0) {
        await refundMcpWriteQuota(auth.actor.workspaceId, quota.dayKey);
        return {
          status: 200,
          payload: toolError(id, 'stale_version', 'Link was modified or archived concurrently. Re-read with get_link and retry.'),
        };
      }
      const updated = await prisma.qrLink.findUnique({ where: { id: existing.id } });
      if (!updated) {
        return { status: 200, payload: toolError(id, 'not_found', 'Link not found after update.') };
      }
      if (auth.actor.environment === 'live') {
        emitWebhookEventAsync({
          workspaceId: auth.actor.workspaceId,
          eventType: 'link.updated',
          payload: { id: updated.id, short_code: updated.shortCode, destination: updated.destinationUrl, source: 'mcp' },
        });
      }
      const shortUrl = formatShortUrl({ code: updated.shortCode }, { domain: APP_URL });
      const qrUrls = buildQrImageUrls({
        origin: APP_URL,
        linkId: updated.id,
        shortCode: updated.shortCode,
        version: updated.version,
      });
      const updatedStyle = readStoredQrStyle(updated.qrStyle);
      const updatedScan = evaluateStoredQrScannability(updatedStyle);
      return {
        status: 200,
        payload: toolSuccess(id, {
          id: updated.id,
          title: updated.label,
          short_url: shortUrl,
          destination: updated.destinationUrl,
          version: updated.version,
          qr: {
            payload: shortUrl,
            ...qrUrls,
            style: serializeQrStyle(updatedStyle),
            scan_check: {
              decodes: updatedScan.grade !== 'risky',
              score: updatedScan.score,
              grade: updatedScan.grade,
              contrast_ratio: updatedScan.contrastRatio,
              issues: updatedScan.issues,
            },
          },
        }),
      };
    }

    return { status: 200, payload: toolError(id, 'unknown_tool', `Unknown tool: ${name}`) };
  }

  // Per MCP Streamable HTTP 2025-03-26, HTTP 404 means invalid session — unknown JSON-RPC method returns HTTP 200 + -32601
  return {
    status: 200,
    payload: { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${body.method}` } },
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return new NextResponse(null, {
    status: 405,
    headers: { ...CORS_HEADERS, Allow: 'POST, DELETE, OPTIONS' },
  });
}

export async function DELETE() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  const contentType = req.headers.get('content-type') || '';
  if (contentType && !contentType.toLowerCase().includes('application/json')) {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Unsupported Content-Type; expected application/json.' } },
      { status: 415, headers: CORS_HEADERS }
    );
  }

  const protocolHeader = req.headers.get('mcp-protocol-version');
  if (protocolHeader && !SUPPORTED_PROTOCOL_VERSIONS.has(protocolHeader.trim())) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32600,
          message: `Unsupported MCP-Protocol-Version "${protocolHeader}". Supported: 2025-03-26, 2024-11-05.`,
        },
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  let parsed: unknown;
  try {
    const rawText = await req.text();
    parsed = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: invalid JSON' } },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  try {
    // Support JSON-RPC 2.0 batch requests per MCP Streamable HTTP 2025-03-26
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) {
        return NextResponse.json(
          { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Empty JSON-RPC batch.' } },
          { status: 400, headers: CORS_HEADERS }
        );
      }
      const results = await Promise.all(parsed.map((item) => handleSingleMessage(req, item as JsonRpcRequest)));
      const responseItems = results.filter((r) => r.payload !== null).map((r) => r.payload);
      if (responseItems.length === 0) {
        return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
      }
      return NextResponse.json(responseItems, { status: 200, headers: CORS_HEADERS });
    }

    const res = await handleSingleMessage(req, parsed as JsonRpcRequest);
    if (res.payload === null) {
      return new NextResponse(null, { status: res.status, headers: CORS_HEADERS });
    }
    return NextResponse.json(res.payload, { status: res.status, headers: CORS_HEADERS });
  } catch (err) {
    console.error('[MCP POST]', err);
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: (parsed as JsonRpcRequest)?.id ?? null,
        error: { code: -32603, message: 'Internal server error' },
      },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
