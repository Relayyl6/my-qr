import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { ENTITLEMENTS } from '@/lib/entitlements';
import {
  aggregateScanRows,
  buildDimensionPayload,
  isValidMetricDimension,
  loadScopedScans,
  METRIC_DIMENSIONS,
  parseMetricLimit,
  parseRangeDays,
} from '@/lib/api/v1/metrics';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/links/[id]/metrics/[dimension]?days=30&limit=25
 * Granular single-link engagement breakdown by dimension.
 */
export const GET = withProblemHandler<{ params: Promise<{ id: string; dimension: string }> }>(
  'v1/links/[id]/metrics/[dimension] GET',
  async (req: NextRequest, { params }: { params: Promise<{ id: string; dimension: string }> }) => {
    const auth = await resolveV1Auth(req, 'analytics:read');
    if (!auth.ok) {
      return problemResponse({
        code: auth.code,
        title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
        status: auth.status,
        detail: auth.detail,
      });
    }

    const { id, dimension: rawDimension } = await params;
    const normalizedDim = rawDimension.trim().toLowerCase();
    if (!isValidMetricDimension(normalizedDim)) {
      return problemResponse({
        code: 'invalid_request',
        title: 'Invalid metrics dimension',
        status: 400,
        detail: `Unsupported dimension "${rawDimension}". Valid dimensions: ${METRIC_DIMENSIONS.join(', ')}.`,
      });
    }

    const requestedDays = parseRangeDays(req.nextUrl.searchParams.get('days'));
    const maxDays = ENTITLEMENTS[auth.actor.tier]?.analytics_range_days ?? 30;
    const days = maxDays === null ? requestedDays : Math.min(requestedDays, maxDays);
    const limit = parseMetricLimit(req.nextUrl.searchParams.get('limit'), 25);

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
    const payload = buildDimensionPayload({
      dimension: normalizedDim,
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
        link_id: scoped.link.id,
        code: scoped.link.shortCode,
        ...payload,
      },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }
);
