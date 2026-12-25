import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { APP_URL } from '@/lib/config';
import { formatShortUrl } from '@/lib/short-url';
import {
  aggregateScanRows,
  buildDimensionPayload,
  loadScopedScans,
  parseMetricLimit,
  parseRangeDays,
} from '@/lib/api/v1/metrics';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/links/[id]/metrics?days=30&limit=10
 * Returns summary, total, daily series, and top countries/cities/devices for one link.
 */
export const GET = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id]/metrics GET',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const auth = await resolveV1Auth(req, 'analytics:read');
    if (!auth.ok) {
      return problemResponse({
        code: auth.code,
        title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
        status: auth.status,
        detail: auth.detail,
      });
    }

    const { id } = await params;
    const requestedDays = parseRangeDays(req.nextUrl.searchParams.get('days'));
    const maxDays = ENTITLEMENTS[auth.actor.tier]?.analytics_range_days ?? 30;
    const days = maxDays === null ? requestedDays : Math.min(requestedDays, maxDays);
    const limit = parseMetricLimit(req.nextUrl.searchParams.get('limit'), 10);

    const scoped = await loadScopedScans({
      workspaceOwnerId: auth.actor.workspaceOwnerId,
      environment: auth.actor.environment,
      linkId: id,
      days,
    });

    if (!scoped.found || !scoped.link) {
      return problemResponse({
        code: 'not_found',
        title: 'Link not found',
        status: 404,
        detail: `Link "${id}" does not exist in this ${auth.actor.environment} workspace.`,
      });
    }

    const agg = aggregateScanRows(scoped.rows);
    const summary = buildDimensionPayload({
      dimension: 'summary',
      days,
      limit,
      environment: auth.actor.environment,
      activeLinks: scoped.activeLinks,
      lifetimeScans: scoped.lifetimeScans,
      since: scoped.since,
      until: scoped.until,
      truncated: scoped.truncated,
      agg,
    });
    const countries = buildDimensionPayload({
      dimension: 'countries',
      days,
      limit,
      environment: auth.actor.environment,
      activeLinks: scoped.activeLinks,
      lifetimeScans: scoped.lifetimeScans,
      since: scoped.since,
      until: scoped.until,
      truncated: scoped.truncated,
      agg,
    });
    const devices = buildDimensionPayload({
      dimension: 'devices',
      days,
      limit,
      environment: auth.actor.environment,
      activeLinks: scoped.activeLinks,
      lifetimeScans: scoped.lifetimeScans,
      since: scoped.since,
      until: scoped.until,
      truncated: scoped.truncated,
      agg,
    });
    const cities = buildDimensionPayload({
      dimension: 'cities',
      days,
      limit,
      environment: auth.actor.environment,
      activeLinks: scoped.activeLinks,
      lifetimeScans: scoped.lifetimeScans,
      since: scoped.since,
      until: scoped.until,
      truncated: scoped.truncated,
      agg,
    });

    return NextResponse.json({
      data: {
        link: {
          id: scoped.link.id,
          code: scoped.link.shortCode,
          title: scoped.link.label,
          short_url: formatShortUrl({ code: scoped.link.shortCode }, { domain: APP_URL }),
          destination: scoped.link.destinationUrl,
          status: scoped.link.published ? 'active' : 'paused',
          lifetime_scans: scoped.link.scanCount,
        },
        range_days: days,
        environment: auth.actor.environment,
        total_scans: agg.totalScans,
        summary,
        daily: agg.dailySeries,
        countries: 'buckets' in countries ? countries.buckets : [],
        cities: 'buckets' in cities ? cities.buckets : [],
        devices: 'buckets' in devices ? devices.buckets : [],
        ...(scoped.truncated ? { truncated: true } : {}),
      },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }
);
