import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { emitWebhookEventAsync } from '@/lib/webhooks/dispatch';
import { resolveRule, type DevicePlatform, type RoutingRule as SimRule } from '@/lib/routing/resolveRule';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET / POST (simulate) /api/v1/links/[id]/rules (Appendix E5)
 */
export const GET = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id]/rules GET',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const link = await prisma.qrLink.findFirst({
    where: { id, userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
    include: { routingRules: { orderBy: { priority: 'asc' } } },
  });
  if (!link) {
    return problemResponse({ code: 'not_found', title: 'Link not found', status: 404, detail: `Link "${id}" not found.` });
  }

  return NextResponse.json({
    data: link.routingRules.map((r) => ({
      id: r.id,
      priority: r.priority,
      label: r.label,
      conditions: r.conditions,
      destination: r.destination,
    })),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});

export const POST = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id]/rules POST',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const link = await prisma.qrLink.findFirst({
    where: { id, userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
    include: { routingRules: { orderBy: { priority: 'asc' } } },
  });
  if (!link) {
    return problemResponse({ code: 'not_found', title: 'Link not found', status: 404, detail: `Link "${id}" not found.` });
  }

  const body = (await req.json().catch(() => ({}))) as {
    device?: DevicePlatform;
    hour?: number;
    country?: string;
  };

  const simRules: SimRule[] = link.routingRules.map((r) => {
    const c = (r.conditions && typeof r.conditions === 'object' ? r.conditions : {}) as Record<string, unknown>;
    const deviceRaw = typeof c.device === 'string' ? c.device.toLowerCase() : undefined;
    const device: DevicePlatform | 'any' | undefined =
      deviceRaw === 'ios' || deviceRaw === 'android' || deviceRaw === 'desktop' || deviceRaw === 'any'
        ? deviceRaw
        : undefined;
    const hours: [number, number] | undefined =
      typeof c.startHour === 'number' && typeof c.endHour === 'number'
        ? [c.startHour, c.endHour]
        : Array.isArray(c.hours) && c.hours.length === 2 && typeof c.hours[0] === 'number' && typeof c.hours[1] === 'number'
        ? [c.hours[0], c.hours[1]]
        : undefined;
    const countries: string[] | undefined =
      Array.isArray(c.countries)
        ? c.countries.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        : typeof c.country === 'string' && c.country.trim().length > 0
        ? [c.country.trim().toUpperCase()]
        : undefined;

    return {
      id: r.id,
      label: r.label || 'Rule',
      destination: r.destination,
      ...(device || hours || countries
        ? {
            match: {
              ...(device ? { device } : {}),
              ...(hours ? { hours } : {}),
              ...(countries ? { countries } : {}),
            },
          }
        : {}),
    };
  });

  const resolved = resolveRule(simRules, link.destinationUrl, {
    device: body.device || 'ios',
    hour: typeof body.hour === 'number' ? body.hour : new Date().getHours(),
    country: body.country || 'NG',
  });

  return NextResponse.json({
    data: resolved,
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});

export const PUT = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id]/rules PUT',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'links:write');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const link = await prisma.qrLink.findFirst({
    where: { id, userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
  });
  if (!link) {
    return problemResponse({ code: 'not_found', title: 'Link not found', status: 404, detail: `Link "${id}" not found.` });
  }

  const body = (await req.json().catch(() => null)) as {
    rules?: Array<{ label?: string; priority?: number; conditions?: Record<string, unknown>; destination: string }>;
  } | null;

  if (!body || !Array.isArray(body.rules)) {
    return problemResponse({
      code: 'validation_error',
      title: 'Invalid rules payload',
      status: 422,
      detail: 'Request body must include a `rules` array.',
    });
  }

  const ent = ENTITLEMENTS[auth.actor.tier];
  const rulesInput = body.rules.slice(0, 25);

  const inspectRuleFlags = (conds: unknown) => {
    const items = Array.isArray(conds) ? conds : conds && typeof conds === 'object' ? [conds] : [];
    let usesTime = false;
    let usesDevice = false;
    let usesGeo = false;
    let usesDays = false;
    let usesTimezone = false;
    for (const raw of items) {
      if (!raw || typeof raw !== 'object') continue;
      const c = raw as Record<string, unknown>;
      const t = typeof c.type === 'string' ? c.type.toLowerCase() : '';
      if (
        t === 'timerange' ||
        t === 'timeslot' ||
        t === 'time' ||
        c.startHour !== undefined ||
        c.endHour !== undefined ||
        c.hours !== undefined ||
        c.timeRange !== undefined ||
        c.timeSlot !== undefined
      ) {
        usesTime = true;
      }
      if (t === 'device' || t === 'os' || c.device !== undefined || c.os !== undefined) {
        usesDevice = true;
      }
      if (
        t === 'country' ||
        t === 'geo' ||
        t === 'region' ||
        c.country !== undefined ||
        c.countries !== undefined ||
        c.geo !== undefined ||
        c.region !== undefined
      ) {
        usesGeo = true;
      }
      if (t === 'schedule' || t === 'days' || c.days !== undefined || c.dayOfWeek !== undefined || c.schedule !== undefined) {
        usesDays = true;
      }
      if (c.timezone !== undefined || c.tz !== undefined) {
        usesTimezone = true;
      }
    }
    return { usesTime, usesDevice, usesGeo, usesDays, usesTimezone };
  };

  const inspected = rulesInput.map((r) => inspectRuleFlags(r?.conditions));
  const timeSlotRules = inspected.filter((f) => f.usesTime);
  if (ent.routing_time_slots !== null && timeSlotRules.length > ent.routing_time_slots) {
    return problemResponse({
      code: ent.routing_time_slots === 0 ? 'entitlement_required' : 'limit_reached',
      title: 'Time-slot routing limit exceeded',
      status: ent.routing_time_slots === 0 ? 403 : 402,
      detail: `Your plan allows up to ${ent.routing_time_slots} time-slot routing rule(s) per link.`,
    });
  }

  const usesDevice = inspected.some((f) => f.usesDevice);
  if (usesDevice && !ent.routing_device_os) {
    return problemResponse({
      code: 'entitlement_required',
      title: 'Device / OS routing requires Pro or higher',
      status: 403,
      detail: 'Upgrade to Pro, Plus, or Ultra to route scans by device or operating system.',
    });
  }

  const usesGeo = inspected.some((f) => f.usesGeo);
  if (usesGeo && !ent.routing_geo_country) {
    return problemResponse({
      code: 'entitlement_required',
      title: 'Country / Geo routing requires Plus or Ultra',
      status: 403,
      detail: 'Upgrade to Plus or Ultra to route scans by visitor country.',
    });
  }

  const usesDays = inspected.some((f) => f.usesDays);
  if (usesDays && ent.routing_day_schedule === 'none') {
    return problemResponse({
      code: 'entitlement_required',
      title: 'Day-of-week scheduling requires Pro or higher',
      status: 403,
      detail: 'Upgrade to Pro, Plus, or Ultra to configure day-of-week routing schedules.',
    });
  }

  const usesTimezone = inspected.some((f) => f.usesTimezone);
  if (usesTimezone && ent.routing_timezones === 'none') {
    return problemResponse({
      code: 'entitlement_required',
      title: 'Custom rule timezones require Plus or Ultra',
      status: 403,
      detail: 'Upgrade to Plus or Ultra to specify per-rule timezones.',
    });
  }
  const validatedRules: Array<{
    priority: number;
    label: string;
    conditions: Record<string, unknown> | Array<Record<string, unknown>>;
    destination: string;
  }> = [];

  for (let i = 0; i < rulesInput.length; i++) {
    const r = rulesInput[i];
    const check = validateDestinationUrl(String(r?.destination || ''));
    if (!check.ok) {
      return problemResponse({
        code: 'validation_error',
        title: `Invalid rule destination at index ${i}`,
        status: 422,
        detail: check.message,
      });
    }
    const safeLabel = typeof r?.label === 'string' && r.label.trim() ? r.label.trim().slice(0, 80) : `Rule ${i + 1}`;
    validatedRules.push({
      priority: typeof r.priority === 'number' && Number.isFinite(r.priority) ? Math.floor(r.priority) : i + 1,
      label: safeLabel,
      conditions: (r.conditions || {}) as Record<string, unknown> | Array<Record<string, unknown>>,
      destination: check.url,
    });
  }

  await prisma.$transaction(async (tx) => {
    await tx.routingRule.deleteMany({ where: { qrLinkId: link.id } });
    for (const r of validatedRules) {
      await tx.routingRule.create({
        data: {
          qrLinkId: link.id,
          priority: r.priority,
          label: r.label,
          conditions: r.conditions as any,
          destination: r.destination,
        },
      });
    }
  });

  if (auth.actor.environment === 'live') {
    emitWebhookEventAsync({
      workspaceId: auth.actor.workspaceId,
      eventType: 'link.updated',
      payload: { id: link.id, short_code: link.shortCode, rule_count: validatedRules.length },
    });
  }

  const saved = await prisma.routingRule.findMany({
    where: { qrLinkId: link.id },
    orderBy: { priority: 'asc' },
  });

  return NextResponse.json({
    data: saved.map((r) => ({
      id: r.id,
      priority: r.priority,
      label: r.label,
      conditions: r.conditions,
      destination: r.destination,
    })),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
