import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import { prisma } from '@/lib/prisma';
import {
  composeWrappedStory,
  type DailyScanRollup,
  type WrappedSlide,
} from '@/lib/wrapped/compose';

export const dynamic = 'force-dynamic';

const PRIVACY_FLOOR_MIN_SCANS = 5;

function pickTopDevice(devices: Map<string, number>): 'ios' | 'android' | 'desktop' | undefined {
  const best = Array.from(devices.entries())
    .filter(([k]) => k === 'ios' || k === 'android' || k === 'desktop')
    .sort((a, b) => b[1] - a[1])[0];
  return best ? (best[0] as 'ios' | 'android' | 'desktop') : undefined;
}

function pickPeakHour(hours: Map<number, number>): number | undefined {
  const best = Array.from(hours.entries()).sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : undefined;
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isPlatformAdminEmail(user.email)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      scope?: 'platform' | 'workspace';
      periodKind?: 'year' | 'month';
      year?: number;
      month?: number;
      enableShare?: boolean;
      includeCustomSlide?: boolean;
      customHeadline?: string;
      customBody?: string;
    };

    const scope: 'platform' | 'workspace' = body.scope === 'workspace' ? 'workspace' : 'platform';
    const periodKind: 'year' | 'month' = body.periodKind === 'month' ? 'month' : 'year';
    const year = Math.min(2035, Math.max(2024, Math.floor(Number(body.year) || new Date().getUTCFullYear())));
    const month = Math.min(12, Math.max(1, Math.floor(Number(body.month) || 12)));

    const padMonth = String(month).padStart(2, '0');
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const periodStartLagos = periodKind === 'month' ? `${year}-${padMonth}-01` : `${year}-01-01`;
    const periodEndLagos =
      periodKind === 'month' ? `${year}-${padMonth}-${String(lastDay).padStart(2, '0')}` : `${year}-12-31`;
    const periodKey = periodKind === 'month' ? `${year}-${padMonth}` : `${year}`;
    const periodLabel = periodKind === 'month' ? `${year}-${padMonth}` : `${year}`;

    const workspaceId =
      scope === 'workspace'
        ? user.activeWorkspaceId || (await ensureActiveWorkspace(user.id)).workspaceId
        : null;

    const dbRollups = await prisma.dailyScanRollup
      .findMany({
        where: {
          lagosDate: { gte: periodStartLagos, lte: periodEndLagos },
          ...(workspaceId ? { workspaceId } : {}),
        },
        orderBy: { lagosDate: 'asc' },
        take: 5000,
      })
      .catch(() => []);

    const dayBuckets = new Map<
      string,
      {
        scans: number;
        uniques: number;
        countries: Map<string, number>;
        devices: Map<string, number>;
        hours: Map<number, number>;
        labels: Map<string, number>;
      }
    >();

    for (const r of dbRollups) {
      let bucket = dayBuckets.get(r.lagosDate);
      if (!bucket) {
        bucket = {
          scans: 0,
          uniques: 0,
          countries: new Map(),
          devices: new Map(),
          hours: new Map(),
          labels: new Map(),
        };
        dayBuckets.set(r.lagosDate, bucket);
      }
      bucket.scans += r.totalScans;
      bucket.uniques += r.uniqueVisitors;

      const byCountry = (r.byCountry || {}) as Record<string, number>;
      for (const [k, v] of Object.entries(byCountry)) {
        const clean = k.trim().toUpperCase();
        if (!clean || clean === 'UNKNOWN') continue;
        bucket.countries.set(clean, (bucket.countries.get(clean) || 0) + Number(v || 0));
      }
      const byDevice = (r.byDevice || {}) as Record<string, number>;
      for (const [k, v] of Object.entries(byDevice)) {
        bucket.devices.set(k.trim().toLowerCase(), (bucket.devices.get(k.trim().toLowerCase()) || 0) + Number(v || 0));
      }
      const byHour = (r.byHour || {}) as Record<string, number>;
      for (const [hKey, v] of Object.entries(byHour)) {
        const h = Number(hKey);
        if (Number.isInteger(h) && h >= 0 && h <= 23) {
          bucket.hours.set(h, (bucket.hours.get(h) || 0) + Number(v || 0));
        }
      }
      if (scope === 'workspace' && r.sourceTitle) {
        bucket.labels.set(r.sourceTitle, (bucket.labels.get(r.sourceTitle) || 0) + r.totalScans);
      }
    }

    // Fallback to raw Scan rows when rollups are empty
    if (dayBuckets.size === 0) {
      const linkIds =
        scope === 'workspace'
          ? (
              await prisma.qrLink.findMany({
                where: { userId: user.id },
                select: { id: true },
              })
            ).map((l) => l.id)
          : null;

      if (linkIds === null || linkIds.length > 0) {
        const scans = await prisma.scan
          .findMany({
            where: {
              ...(linkIds ? { qrLinkId: { in: linkIds } } : {}),
              scannedAt: {
                gte: new Date(`${periodStartLagos}T00:00:00.000Z`),
                lte: new Date(`${periodEndLagos}T23:59:59.999Z`),
              },
              OR: [{ ruleFiredId: null }, { NOT: { ruleFiredId: { startsWith: 'click:' } } }],
            },
            select: { scannedAt: true, country: true, device: true },
            orderBy: { scannedAt: 'desc' },
            take: 25_000,
          })
          .catch(() => []);

        for (const s of scans) {
          const dayKey = s.scannedAt.toISOString().slice(0, 10);
          let bucket = dayBuckets.get(dayKey);
          if (!bucket) {
            bucket = {
              scans: 0,
              uniques: 0,
              countries: new Map(),
              devices: new Map(),
              hours: new Map(),
              labels: new Map(),
            };
            dayBuckets.set(dayKey, bucket);
          }
          bucket.scans += 1;
          bucket.uniques += 1;
          const code = (s.country || '').trim().toUpperCase();
          if (code && code !== 'UNKNOWN') {
            bucket.countries.set(code, (bucket.countries.get(code) || 0) + 1);
          }
          const dev = (s.device || '').trim().toLowerCase();
          if (dev) {
            bucket.devices.set(dev, (bucket.devices.get(dev) || 0) + 1);
          }
          const hour = (s.scannedAt.getUTCHours() + 1) % 24;
          bucket.hours.set(hour, (bucket.hours.get(hour) || 0) + 1);
        }
      }
    }

    const countryTotals = new Map<string, number>();
    for (const b of Array.from(dayBuckets.values())) {
      for (const [c, cnt] of Array.from(b.countries.entries())) {
        countryTotals.set(c, (countryTotals.get(c) || 0) + cnt);
      }
    }

    const rollups: DailyScanRollup[] = Array.from(dayBuckets.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, b]) => {
        const topCountry = Array.from(b.countries.entries())
          .filter(([c]) => (countryTotals.get(c) || 0) >= PRIVACY_FLOOR_MIN_SCANS)
          .sort((x, y) => y[1] - x[1])[0]?.[0];
        const topLinkLabel = Array.from(b.labels.entries()).sort((x, y) => y[1] - x[1])[0]?.[0];
        return {
          date,
          scans: b.scans,
          uniqueVisitors: b.uniques,
          topCountry,
          topDevice: pickTopDevice(b.devices),
          peakHour: pickPeakHour(b.hours),
          topLinkLabel,
        };
      });

    const story = composeWrappedStory(periodLabel, rollups);
    const slides: WrappedSlide[] = [...story.slides];
    const customHeadline = String(body.customHeadline || '').trim();
    const customBody = String(body.customBody || '').trim();
    if (body.includeCustomSlide && customHeadline) {
      const editorialSlide: WrappedSlide = {
        id: 'custom_editorial',
        kind: 'intro',
        eyebrow: 'Note from DynamicQR',
        headline: customHeadline.slice(0, 120),
        subcopy: customBody.slice(0, 280),
      };
      if (slides.length > 1) {
        slides.splice(slides.length - 1, 0, editorialSlide);
      } else {
        slides.push(editorialSlide);
      }
    }

    const totalUnique = rollups.reduce((sum, r) => sum + r.uniqueVisitors, 0);
    const hash = crypto
      .createHash('sha256')
      .update(JSON.stringify({ scope, workspaceId, periodKey, totalScans: story.totalScans, slides }))
      .digest('hex');

    const slug =
      scope === 'platform'
        ? `platform-${periodKey}`
        : `ws-${(workspaceId || user.id).slice(-6)}-${periodKey}`;

    const publish = body.enableShare !== false;

    const existing = await prisma.wrappedDocument.findUnique({ where: { slug } }).catch(() => null);

    const saved = existing
      ? await prisma.wrappedDocument.update({
          where: { id: existing.id },
          data: {
            periodLabel,
            periodStartLagos,
            periodEndLagos,
            status: publish ? 'published' : 'draft',
            publicShareEnabled: publish,
            revokedAt: null,
            totalScans: story.totalScans,
            uniqueVisitors: totalUnique,
            archetypeKey: story.archetype?.id ?? null,
            slidesJson: slides as unknown as Prisma.InputJsonValue,
            metricsSnapshotJson: {
              daysActive: rollups.length,
              totalScans: story.totalScans,
              uniqueVisitors: totalUnique,
            } as Prisma.InputJsonValue,
            sourceRollupHash: hash,
            publishedAt: publish ? new Date() : existing.publishedAt,
          },
        })
      : await prisma.wrappedDocument.create({
          data: {
            scope,
            workspaceId,
            periodKey,
            periodLabel,
            periodStartLagos,
            periodEndLagos,
            version: 1,
            slug,
            status: publish ? 'published' : 'draft',
            publicShareEnabled: publish,
            showLocationsPublic: scope === 'platform',
            hideLabelsPublic: scope === 'platform',
            totalScans: story.totalScans,
            uniqueVisitors: totalUnique,
            archetypeKey: story.archetype?.id ?? null,
            slidesJson: slides as unknown as Prisma.InputJsonValue,
            metricsSnapshotJson: {
              daysActive: rollups.length,
              totalScans: story.totalScans,
              uniqueVisitors: totalUnique,
            } as Prisma.InputJsonValue,
            sourceRollupHash: hash,
            createdById: user.id,
            publishedAt: publish ? new Date() : null,
          },
        });

    return NextResponse.json({
      shareSlug: saved.slug,
      document: {
        id: saved.id,
        slug: saved.slug,
        periodLabel: saved.periodLabel,
        totalScans: saved.totalScans,
        slides,
      },
    });
  } catch (err) {
    console.error('[wrapped/generate]', err);
    return NextResponse.json({ error: 'Could not generate Wrapped snapshot.' }, { status: 500 });
  }
}
