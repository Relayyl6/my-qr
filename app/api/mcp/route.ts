// app/api/mcp/route.ts — Authenticated Remote HTTP JSON-RPC 2.0 MCP Server (Workstream W)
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

export const dynamic = 'force-dynamic';

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const MCP_TOOLS = [
  {
    name: 'validate_url',
    description: 'Validate and normalize a destination URL for DynamicQR links.',
    readOnly: true,
    inputSchema: { type: 'object', required: ['url'], properties: { url: { type: 'string' } } },
  },
  {
    name: 'evaluate_qr_scannability',
    description: 'Compute contrast ratio and scannability score for a QR style.',
    readOnly: true,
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
    readOnly: true,
    inputSchema: { type: 'object', properties: { target: { type: 'string', enum: ['storefront', 'vcard'] } } },
  },
  {
    name: 'list_links',
    description: 'List active QR links in the authenticated workspace.',
    readOnly: true,
    inputSchema: { type: 'object', properties: { limit: { type: 'number' } } },
  },
  {
    name: 'get_link',
    description: 'Fetch a single QR link by ID in the authenticated workspace.',
    readOnly: true,
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
  },
  {
    name: 'create_link',
    description: 'Create a new dynamic short link (counts against your daily workspace write limit).',
    readOnly: false,
    inputSchema: {
      type: 'object',
      required: ['destination'],
      properties: { destination: { type: 'string' }, title: { type: 'string' } },
    },
  },
  {
    name: 'update_link',
    description: 'Update an existing link destination or title (counts against your daily workspace write limit).',
    readOnly: false,
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: { id: { type: 'string' }, destination: { type: 'string' }, title: { type: 'string' } },
    },
  },
  {
    name: 'get_usage',
    description: 'Check current workspace plan limits and active usage counts.',
    readOnly: true,
    inputSchema: { type: 'object', properties: {} },
  },
];

async function consumeMcpWriteQuota(workspaceId: string, tier: keyof typeof ENTITLEMENTS): Promise<{ allowed: boolean; limit: number; used: number }> {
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

  if (inc.count === 0) {
    return { allowed: false, limit, used };
  }

  return { allowed: true, limit, used };
}

const SUPPORTED_PROTOCOL_VERSIONS = new Set(['2025-03-26', '2024-11-05']);

export async function GET() {
  return new NextResponse(null, {
    status: 405,
    headers: { Allow: 'POST, DELETE' },
  });
}

export async function DELETE() {
  return new NextResponse(null, { status: 204 });
}

export async function POST(req: NextRequest) {
  let body: JsonRpcRequest | null = null;
  try {
    const rawText = await req.text();
    body = JSON.parse(rawText) as JsonRpcRequest;
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: invalid JSON' } },
      { status: 400 }
    );
  }
  const id = body?.id ?? null;

  if (!body || body.jsonrpc !== '2.0' || !body.method) {
    return NextResponse.json(
      { jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' } },
      { status: 400 }
    );
  }

  // Streamable HTTP MCP notifications (no id, e.g. notifications/initialized) must return 202 Accepted
  if (body.method.startsWith('notifications/')) {
    return new NextResponse(null, { status: 202 });
  }

  if (body.method === 'ping') {
    return NextResponse.json({ jsonrpc: '2.0', id, result: {} });
  }

  try {

  if (body.method === 'initialize') {
    const requestedVersion =
      typeof body.params?.protocolVersion === 'string' ? body.params.protocolVersion : '2025-03-26';
    const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requestedVersion)
      ? requestedVersion
      : '2025-03-26';
    return NextResponse.json({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion,
        serverInfo: { name: 'dynamicqr-mcp', version: '1.2.0' },
        capabilities: { tools: {} },
      },
    });
  }

  if (body.method === 'tools/list') {
    return NextResponse.json({
      jsonrpc: '2.0',
      id,
      result: {
        tools: MCP_TOOLS.map((t) => ({
          ...t,
          annotations: {
            readOnlyHint: t.readOnly,
            destructiveHint: false,
            idempotentHint: t.readOnly,
          },
        })),
      },
    });
  }

  if (body.method === 'tools/call') {
    const name = String(body.params?.name || '');
    const args = (body.params?.arguments as Record<string, unknown>) || {};

    // Public utility tools (read-only, zero tenant data)
    if (name === 'validate_url') {
      const result = validateDestinationUrl(String(args.url || ''));
      return NextResponse.json({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(result) }] } });
    }
    if (name === 'evaluate_qr_scannability') {
      const result = evaluateQrScannability({
        fgHex: String(args.fgHex || '#11140F'),
        bgHex: String(args.bgHex || '#FFFFFF'),
        quietZoneModules: Number(args.quietZoneModules ?? 4),
        logoCoveragePct: Number(args.logoCoveragePct ?? 0),
        errorCorrection: (['L', 'M', 'Q', 'H'].includes(String(args.errorCorrection))
          ? String(args.errorCorrection)
          : 'M') as 'L' | 'M' | 'Q' | 'H',
      });
      return NextResponse.json({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(result) }] } });
    }
    if (name === 'list_looks') {
      const target = args.target === 'storefront' || args.target === 'vcard' ? args.target : null;
      const items = target ? LOOKS_CATALOG.filter((l) => l.target === target) : LOOKS_CATALOG;
      return NextResponse.json({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(items) }] } });
    }

    // Authenticated workspace tools
    const isWrite = name === 'create_link' || name === 'update_link';
    const auth = await resolveV1Auth(req, isWrite ? 'links:write' : 'links:read');
    if (!auth.ok) {
      return NextResponse.json(
        { jsonrpc: '2.0', id, error: { code: -32001, message: auth.detail } },
        { status: auth.status }
      );
    }

    if (name === 'list_links') {
      const rawLimit = Number(args.limit ?? 20);
      const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, Math.floor(rawLimit))) : 20;
      const links = await prisma.qrLink.findMany({
        where: { userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: { id: true, label: true, shortCode: true, destinationUrl: true, scanCount: true },
      });
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                links.map((l) => ({
                  id: l.id,
                  title: l.label,
                  short_url: formatShortUrl({ code: l.shortCode }, { domain: APP_URL }),
                  destination: l.destinationUrl,
                  scans: l.scanCount,
                }))
              ),
            },
          ],
        },
      });
    }

    if (name === 'get_link') {
      const link = await prisma.qrLink.findFirst({
        where: { id: typeof args.id === 'string' ? args.id : '', userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
        select: {
          id: true,
          label: true,
          shortCode: true,
          destinationUrl: true,
          scanCount: true,
          published: true,
          version: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      if (!link) {
        return NextResponse.json({ jsonrpc: '2.0', id, error: { code: -32004, message: 'Link not found' } }, { status: 404 });
      }
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                id: link.id,
                title: link.label,
                code: link.shortCode,
                short_url: formatShortUrl({ code: link.shortCode }, { domain: APP_URL }),
                destination: link.destinationUrl,
                scans: link.scanCount,
                status: link.published ? 'active' : 'paused',
                version: link.version,
                created_at: link.createdAt.toISOString(),
                updated_at: link.updatedAt.toISOString(),
              }),
            },
          ],
        },
      });
    }

    if (name === 'get_usage') {
      const linksCount = await prisma.qrLink.count({
        where: { userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
      });
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                tier: auth.actor.tier,
                environment: auth.actor.environment,
                links_used: linksCount,
                links_limit: ENTITLEMENTS[auth.actor.tier]?.links_total === undefined ? 5 : ENTITLEMENTS[auth.actor.tier].links_total,
                mcp_writes_per_day: ENTITLEMENTS[auth.actor.tier]?.mcp_writes_per_day ?? 5,
              }),
            },
          ],
        },
      });
    }

    if (name === 'create_link') {
      const check = validateDestinationUrl(typeof args.destination === 'string' ? args.destination : '');
      if (!check.ok) {
        return NextResponse.json({ jsonrpc: '2.0', id, error: { code: -32602, message: check.message } }, { status: 400 });
      }
      const maxLinks = ENTITLEMENTS[auth.actor.tier]?.links_total;
      if (maxLinks !== null && maxLinks !== undefined && auth.actor.environment === 'live') {
        const currentCount = await prisma.qrLink.count({
          where: { userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
        });
        if (currentCount >= maxLinks) {
          return NextResponse.json(
            { jsonrpc: '2.0', id, error: { code: -32003, message: `Plan link limit reached (${currentCount}/${maxLinks}). Upgrade to create more links.` } },
            { status: 403 }
          );
        }
      }
      let code = '';
      for (let i = 0; i < 8; i++) {
        const candidate = generateBase62Code(5);
        if (isReservedRootSlug(candidate)) continue;
        const [clash, aliasClash] = await Promise.all([
          prisma.qrLink.findFirst({ where: { slugFold: candidate.toLowerCase() }, select: { id: true } }),
          prisma.linkAlias.findUnique({ where: { slugFold: candidate.toLowerCase() }, select: { id: true } }),
        ]);
        if (!clash && !aliasClash) {
          code = candidate;
          break;
        }
      }
      if (!code) code = generateBase62Code(7);
      const quota = await consumeMcpWriteQuota(auth.actor.workspaceId, auth.actor.tier);
      if (!quota.allowed) {
        return NextResponse.json(
          { jsonrpc: '2.0', id, error: { code: -32029, message: `Daily MCP write cap reached (${quota.used}/${quota.limit}).` } },
          { status: 429 }
        );
      }
      const cleanTitle = typeof args.title === 'string' && args.title.trim() ? args.title.trim().slice(0, 80) : code;
      const created = await prisma.qrLink.create({
        data: {
          shortCode: code,
          slugFold: code.toLowerCase(),
          environment: auth.actor.environment,
          rootAllowed: true,
          qrPayloadKind: 'root',
          destinationUrl: check.url,
          label: cleanTitle,
          userId: auth.actor.workspaceOwnerId,
          published: true,
        },
      });
      if (auth.actor.environment === 'live') {
        emitWebhookEventAsync({
          workspaceId: auth.actor.workspaceId,
          eventType: 'link.created',
          payload: { id: created.id, short_code: created.shortCode, destination: created.destinationUrl, source: 'mcp' },
        });
      }
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                id: created.id,
                short_url: formatShortUrl({ code: created.shortCode }, { domain: APP_URL }),
                destination: created.destinationUrl,
              }),
            },
          ],
        },
      });
    }

    if (name === 'update_link') {
      const existing = await prisma.qrLink.findFirst({
        where: { id: typeof args.id === 'string' ? args.id : '', userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
      });
      if (!existing) {
        return NextResponse.json({ jsonrpc: '2.0', id, error: { code: -32004, message: 'Link not found' } }, { status: 404 });
      }
      const data: { destinationUrl?: string; label?: string; version?: { increment: number } } = {};
      if (typeof args.destination === 'string') {
        const check = validateDestinationUrl(args.destination);
        if (!check.ok) {
          return NextResponse.json({ jsonrpc: '2.0', id, error: { code: -32602, message: check.message } }, { status: 400 });
        }
        data.destinationUrl = check.url;
      }
      if (typeof args.title === 'string' && args.title.trim()) {
        data.label = args.title.trim().slice(0, 80);
      }
      if (Object.keys(data).length === 0) {
        return NextResponse.json({ jsonrpc: '2.0', id, error: { code: -32602, message: 'Provide destination or title to update.' } }, { status: 400 });
      }
      data.version = { increment: 1 };
      const quota = await consumeMcpWriteQuota(auth.actor.workspaceId, auth.actor.tier);
      if (!quota.allowed) {
        return NextResponse.json(
          { jsonrpc: '2.0', id, error: { code: -32029, message: `Daily MCP write cap reached (${quota.used}/${quota.limit}).` } },
          { status: 429 }
        );
      }
      const updated = await prisma.qrLink.update({ where: { id: existing.id }, data });
      if (auth.actor.environment === 'live') {
        emitWebhookEventAsync({
          workspaceId: auth.actor.workspaceId,
          eventType: 'link.updated',
          payload: { id: updated.id, short_code: updated.shortCode, destination: updated.destinationUrl, source: 'mcp' },
        });
      }
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify({ id: updated.id, destination: updated.destinationUrl, version: updated.version }) }] },
      });
    }

    return NextResponse.json(
      { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown tool: ${name}` } },
      { status: 400 }
    );
  }

  return NextResponse.json(
    { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${body.method}` } },
    { status: 404 }
  );
  } catch (err) {
    console.error('[MCP POST]', err);
    return NextResponse.json(
      { jsonrpc: '2.0', id, error: { code: -32603, message: 'Internal server error' } },
      { status: 500 }
    );
  }
}
