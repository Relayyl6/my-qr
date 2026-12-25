import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import { prisma } from '@/lib/prisma';
import {
  composeWrappedStory,
  resolveWrappedTheme,
  WRAPPED_ARCHETYPES,
  type DailyScanRollup,
  type WrappedArchetypeId,
  type WrappedSlide,
  type WrappedThemeConfig,
} from '@/lib/wrapped/compose';

export const dynamic = 'force-dynamic';

const PRIVACY_FLOOR_MIN_SCANS = 5;

function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && isPlatformAdminEmail(email));
}

function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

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

function isIsoDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isAdminEmail(user.email)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      scope?: 'platform' | 'workspace';
      periodKind?: 'year' | 'quarter' | 'month' | 'custom';
      year?: number;
      quarter?: number;
      month?: number;
      customStart?: string;
      customEnd?: string;
      timezone?: string;
      customSlug?: string;
      enableShare?: boolean;
      showLocationsPublic?: boolean;
      hideLabelsPublic?: boolean;
      includeCustomSlide?: boolean;
      customHeadline?: string;
      customBody?: string;
      theme?: Partial<WrappedThemeConfig>;
      sourceWatermark?: string;
      slidesOverride?: WrappedSlide[];
      archetypeOverride?: WrappedArchetypeId | 'auto';
      previewOnly?: boolean;
    };

    const scope: 'platform' | 'workspace' = body.scope === 'workspace' ? 'workspace' : 'platform';
    const periodKind: 'year' | 'quarter' | 'month' | 'custom' =
      body.periodKind && ['year', 'quarter', 'month', 'custom'].includes(body.periodKind)
        ? body.periodKind
        : 'year';
    const year = Math.min(2035, Math.max(2024, Math.floor(Number(body.year) || new Date().getUTCFullYear())));
    const quarter = Math.min(4, Math.max(1, Math.floor(Number(body.quarter) || 4)));
    const month = Math.min(12, Math.max(1, Math.floor(Number(body.month) || 12)));
    const timezone = (body.timezone || 'Africa/Lagos').trim().slice(0, 64) || 'Africa/Lagos';

    let periodStartLagos = `${year}-01-01`;
    let periodEndLagos = `${year}-12-31`;
    let periodKey = `${year}`;
    let periodLabel = `${year}`;

    if (periodKind === 'month') {
      const padMonth = String(month).padStart(2, '0');
      const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
      periodStartLagos = `${year}-${padMonth}-01`;
      periodEndLagos = `${year}-${padMonth}-${String(lastDay).padStart(2, '0')}`;
      periodKey = `${year}-${padMonth}`;
      periodLabel = `${year}-${padMonth}`;
    } else if (periodKind === 'quarter') {
      const startMonth = (quarter - 1) * 3 + 1;
      const endMonth = startMonth + 2;
      const lastDay = new Date(Date.UTC(year, endMonth, 0)).getUTCDate();
      periodStartLagos = `${year}-${String(startMonth).padStart(2, '0')}-01`;
      periodEndLagos = `${year}-${String(endMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      periodKey = `${year}-q${quarter}`;
      periodLabel = `Q${quarter} ${year}`;
    } else if (periodKind === 'custom' && isIsoDate(body.customStart) && isIsoDate(body.customEnd)) {
      periodStartLagos = body.customStart <= body.customEnd ? body.customStart : body.customEnd;
      periodEndLagos = body.customStart <= body.customEnd ? body.customEnd : body.customStart;
      periodKey = `${periodStartLagos}-to-${periodEndLagos}`;
      periodLabel = `${periodStartLagos} → ${periodEndLagos}`;
    }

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
      const userLinks =
        scope === 'workspace'
          ? await prisma.qrLink.findMany({
              where: { userId: user.id },
              select: { id: true, label: true, shortCode: true },
            })
          : null;
      const linkIds = userLinks ? userLinks.map((l) => l.id) : null;
      const labelById = userLinks ? new Map(userLinks.map((l) => [l.id, l.label || l.shortCode])) : null;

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
            select: { qrLinkId: true, scannedAt: true, country: true, device: true },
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
          const lbl = labelById?.get(s.qrLinkId);
          if (lbl) {
            bucket.labels.set(lbl, (bucket.labels.get(lbl) || 0) + 1);
          }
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
    const { config: resolvedTheme } = resolveWrappedTheme(body.theme);

    let effectiveArchetypeId: WrappedArchetypeId | null = story.archetype?.id ?? null;
    if (body.archetypeOverride && body.archetypeOverride !== 'auto' && body.archetypeOverride in WRAPPED_ARCHETYPES) {
      effectiveArchetypeId = body.archetypeOverride;
    }

    let slides: WrappedSlide[];
    if (Array.isArray(body.slidesOverride) && body.slidesOverride.length > 0 && !body.previewOnly) {
      slides = body.slidesOverride.slice(0, 24).map((s, idx) => ({
        id: String(s.id || `slide_${idx + 1}`).slice(0, 64),
        kind: s.kind || 'custom',
        eyebrow: String(s.eyebrow || '').slice(0, 80),
        headline: String(s.headline || '').slice(0, 140),
        metric: s.metric ? String(s.metric).slice(0, 48) : undefined,
        subcopy: String(s.subcopy || '').slice(0, 320),
        badge: s.badge ? String(s.badge).slice(0, 48) : undefined,
        hidden: Boolean(s.hidden),
        ctaLabel: s.ctaLabel ? String(s.ctaLabel).slice(0, 48) : undefined,
        ctaUrl:
          typeof s.ctaUrl === 'string' && /^(https?:\/\/|\/)/i.test(s.ctaUrl.trim())
            ? s.ctaUrl.trim().slice(0, 240)
            : undefined,
        evidence: Array.isArray(s.evidence)
          ? s.evidence.slice(0, 5).map((e) => String(e).slice(0, 160))
          : undefined,
        chartBars: Array.isArray(s.chartBars)
          ? s.chartBars.slice(0, 6).map((b) => {
              const v = Number(b.value);
              return {
                label: String(b.label || '').slice(0, 48),
                value: Number.isFinite(v) && v >= 0 ? v : 0,
                displayValue: b.displayValue ? String(b.displayValue).slice(0, 24) : undefined,
              };
            })
          : undefined,
      }));
    } else {
      slides = [...story.slides];
      if (effectiveArchetypeId && effectiveArchetypeId !== story.archetype?.id) {
        const overridden = WRAPPED_ARCHETYPES[effectiveArchetypeId];
        slides = slides.map((s) =>
          s.kind === 'archetype'
            ? { ...s, headline: overridden.title, subcopy: overridden.tagline }
            : s
        );
      }
      const customHeadline = String(body.customHeadline || '').trim();
      const customBody = String(body.customBody || '').trim();
      if (body.includeCustomSlide && customHeadline) {
        const editorialSlide: WrappedSlide = {
          id: 'custom_editorial',
          kind: 'custom',
          eyebrow: `Note from ${resolvedTheme.brandName}`,
          headline: customHeadline.slice(0, 120),
          subcopy: customBody.slice(0, 280),
        };
        if (slides.length > 1) {
          slides.splice(slides.length - 1, 0, editorialSlide);
        } else {
          slides.push(editorialSlide);
        }
      }
    }

    const totalUnique = rollups.reduce((sum, r) => sum + r.uniqueVisitors, 0);

    // Preview-only mode pulls live DB metrics & composed slides without persisting
    if (body.previewOnly) {
      return NextResponse.json({
        previewOnly: true,
        document: {
          periodLabel,
          periodStartLagos,
          periodEndLagos,
          totalScans: story.totalScans,
          uniqueVisitors: totalUnique,
          daysActive: rollups.length,
          archetypeKey: effectiveArchetypeId,
          slides,
          theme: resolvedTheme,
        },
      });
    }

    const hash = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          scope,
          workspaceId,
          periodKey,
          totalScans: story.totalScans,
          slides,
          theme: resolvedTheme,
        })
      )
      .digest('hex');

    const defaultSlug =
      scope === 'platform'
        ? `platform-${periodKey}`
        : `ws-${(workspaceId || user.id).slice(-6)}-${periodKey}`;

    const requestedSlug = typeof body.customSlug === 'string' ? sanitizeSlug(body.customSlug) : '';
    const slug = requestedSlug.length >= 3 ? requestedSlug : defaultSlug;

    const publish = body.enableShare !== false;
    const showLocationsPublic =
      typeof body.showLocationsPublic === 'boolean' ? body.showLocationsPublic : scope === 'platform';
    const hideLabelsPublic =
      typeof body.hideLabelsPublic === 'boolean' ? body.hideLabelsPublic : scope === 'platform';
    const sourceWatermark = (body.sourceWatermark || resolvedTheme.brandName || 'DynamicQR').trim().slice(0, 64);

    const existing = await prisma.wrappedDocument.findUnique({ where: { slug } }).catch(() => null);

    const saved = existing
      ? await prisma.wrappedDocument.update({
          where: { id: existing.id },
          data: {
            periodLabel,
            periodStartLagos,
            periodEndLagos,
            version: existing.version + 1,
            status: publish ? 'published' : 'draft',
            publicShareEnabled: publish,
            showLocationsPublic,
            hideLabelsPublic,
            revokedAt: null,
            totalScans: story.totalScans,
            uniqueVisitors: totalUnique,
            archetypeKey: effectiveArchetypeId,
            slidesJson: slides as unknown as Prisma.InputJsonValue,
            themeJson: resolvedTheme as unknown as Prisma.InputJsonValue,
            timezone,
            sourceWatermark,
            metricsSnapshotJson: {
              daysActive: rollups.length,
              totalScans: story.totalScans,
              uniqueVisitors: totalUnique,
              countriesReached: countryTotals.size,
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
            showLocationsPublic,
            hideLabelsPublic,
            totalScans: story.totalScans,
            uniqueVisitors: totalUnique,
            archetypeKey: effectiveArchetypeId,
            slidesJson: slides as unknown as Prisma.InputJsonValue,
            themeJson: resolvedTheme as unknown as Prisma.InputJsonValue,
            timezone,
            sourceWatermark,
            metricsSnapshotJson: {
              daysActive: rollups.length,
              totalScans: story.totalScans,
              uniqueVisitors: totalUnique,
              countriesReached: countryTotals.size,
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
        scope: saved.scope,
        periodLabel: saved.periodLabel,
        status: saved.status,
        publicShareEnabled: saved.publicShareEnabled,
        showLocationsPublic: saved.showLocationsPublic,
        hideLabelsPublic: saved.hideLabelsPublic,
        totalScans: saved.totalScans,
        uniqueVisitors: saved.uniqueVisitors,
        archetypeKey: saved.archetypeKey,
        timezone: saved.timezone,
        sourceWatermark: saved.sourceWatermark,
        slides,
        theme: resolvedTheme,
      },
    });
  } catch (err) {
    console.error('[wrapped/generate]', err);
    return NextResponse.json({ error: 'Could not generate Wrapped snapshot.' }, { status: 500 });
  }
}
