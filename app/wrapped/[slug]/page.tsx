import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import {
  composeWrappedStory,
  WRAPPED_ARCHETYPES,
  type DailyScanRollup,
  type WrappedArchetypeId,
  type WrappedStory,
  type WrappedThemeConfig,
} from '@/lib/wrapped/compose';
import WrappedStoryPlayer from '@/components/WrappedStoryPlayer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'DynamicQR Wrapped',
  robots: { index: false, follow: false },
};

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

export default async function WrappedStoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug: rawSlug } = await params;
  let slug = '2026';
  try {
    slug = decodeURIComponent(rawSlug || '2026');
  } catch {
    slug = rawSlug || '2026';
  }
  const isPersonalSlug = slug.toLowerCase() === 'me';
  const currentYear = new Date().getUTCFullYear();
  const periodLabel = isPersonalSlug ? String(currentYear) : slug.replace(/-/g, ' ').toUpperCase();
  const user = await getCurrentUser().catch(() => null);

  // 1. Read immutable pre-computed WrappedDocument snapshot first (skipped for /wrapped/me so every user sees their own data).
  const doc = isPersonalSlug
    ? null
    : await prisma.wrappedDocument
        .findUnique({ where: { slug } })
        .catch(() => null);

  if (doc) {
    let isOwner = false;
    if (user && doc.workspaceId) {
      if (user.activeWorkspaceId === doc.workspaceId) {
        isOwner = true;
      } else {
        const member = await prisma.workspaceMember
          .findFirst({ where: { workspaceId: doc.workspaceId, userId: user.id }, select: { id: true } })
          .catch(() => null);
        isOwner = Boolean(member);
      }
    }

    const isReadable =
      isOwner ||
      (doc.status === 'published' && doc.publicShareEnabled && !doc.revokedAt);

    if (!isReadable) {
      notFound();
    }

    if (Array.isArray(doc.slidesJson)) {
      const redactLocations = Boolean(!doc.showLocationsPublic && !isOwner);
      const redactLabels = Boolean(doc.hideLabelsPublic && !isOwner);
      const rawSlides = doc.slidesJson as unknown as WrappedStory['slides'];
      const slides = rawSlides
        .filter((slide) => !slide.hidden)
        .filter((slide) => !(redactLocations && slide.kind === 'top_country'))
        .map((slide) => {
          if (!redactLabels) return slide;
          const nextHeadline = slide.kind === 'top_link' ? 'Your top-performing link' : slide.headline;
          const nextSubcopy = slide.subcopy
            ? slide.subcopy
                .replace(/"[^"]+"/g, '"your top link"')
                .replace(/'[^']+'/g, "'your top link'")
            : slide.subcopy;
          return { ...slide, headline: nextHeadline, subcopy: nextSubcopy };
        });

      const docTheme =
        doc.themeJson && typeof doc.themeJson === 'object'
          ? (doc.themeJson as Partial<WrappedThemeConfig>)
          : undefined;
      const archKey =
        doc.archetypeKey && doc.archetypeKey in WRAPPED_ARCHETYPES
          ? (doc.archetypeKey as WrappedArchetypeId)
          : null;

      const story: WrappedStory = {
        periodLabel: doc.periodLabel || periodLabel,
        totalScans: doc.totalScans,
        uniqueVisitors: doc.uniqueVisitors,
        shareSlug: doc.slug,
        theme: {
          ...docTheme,
          ...(doc.sourceWatermark ? { brandName: doc.sourceWatermark } : {}),
        },
        ...(archKey
          ? {
              archetype: {
                id: archKey,
                title: WRAPPED_ARCHETYPES[archKey].title,
                tagline: WRAPPED_ARCHETYPES[archKey].tagline,
                evidence: slides.find((s) => s.kind === 'archetype')?.evidence || [],
              },
            }
          : {}),
        slides,
      };

      return <WrappedStoryPlayer story={story} showAnalyticsLink={Boolean(user)} />;
    }
  }

  // 2. Strict tenant isolation: never query rollups across workspaces when signed out.
  if (!user) {
    const emptyStory = composeWrappedStory(periodLabel, []);
    return <WrappedStoryPlayer story={emptyStory} showAnalyticsLink={false} />;
  }

  const workspaceId =
    user.activeWorkspaceId ||
    (await ensureActiveWorkspace(user.id).catch(() => null))?.workspaceId ||
    null;

  const yearMatch = slug.match(/\b(20\d{2})\b/);
  const targetYear = yearMatch ? Number(yearMatch[1]) : new Date().getUTCFullYear();
  const startKey = `${targetYear}-01-01`;
  const endKey = `${targetYear}-12-31`;

  const dbRollups = workspaceId
    ? await prisma.dailyScanRollup
        .findMany({
          where: {
            workspaceId,
            lagosDate: { gte: startKey, lte: endKey },
          },
          orderBy: { lagosDate: 'asc' },
          take: 2000,
        })
        .catch(() => [])
    : [];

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

    const countryMap = (r.byCountry || {}) as Record<string, number>;
    for (const [code, cnt] of Object.entries(countryMap)) {
      const clean = code.trim().toUpperCase();
      if (!clean || clean === 'UNKNOWN') continue;
      bucket.countries.set(clean, (bucket.countries.get(clean) || 0) + Number(cnt || 0));
    }

    const deviceMap = (r.byDevice || {}) as Record<string, number>;
    for (const [dev, cnt] of Object.entries(deviceMap)) {
      const clean = dev.trim().toLowerCase();
      bucket.devices.set(clean, (bucket.devices.get(clean) || 0) + Number(cnt || 0));
    }

    const hourMap = (r.byHour || {}) as Record<string, number>;
    for (const [hKey, cnt] of Object.entries(hourMap)) {
      const h = Number(hKey);
      if (Number.isInteger(h) && h >= 0 && h <= 23) {
        bucket.hours.set(h, (bucket.hours.get(h) || 0) + Number(cnt || 0));
      }
    }

    if (r.sourceTitle) {
      bucket.labels.set(r.sourceTitle, (bucket.labels.get(r.sourceTitle) || 0) + r.totalScans);
    }
  }

  // Fallback to workspace owner's raw Scan rows if rollups are empty for this year
  if (dayBuckets.size === 0) {
    const ownerRow = workspaceId
      ? await prisma.workspace
          .findUnique({ where: { id: workspaceId }, select: { ownerId: true } })
          .catch(() => null)
      : null;
    const ownerId = ownerRow?.ownerId || user.id;
    const userLinks = await prisma.qrLink
      .findMany({
        where: { userId: ownerId },
        select: { id: true, label: true, shortCode: true },
      })
      .catch(() => []);

    if (userLinks.length > 0) {
      const labelById = new Map(userLinks.map((l) => [l.id, l.label || l.shortCode]));
      const scans = await prisma.scan
        .findMany({
          where: {
            qrLinkId: { in: userLinks.map((l) => l.id) },
            scannedAt: {
              gte: new Date(`${startKey}T00:00:00.000Z`),
              lte: new Date(`${endKey}T23:59:59.999Z`),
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
        const hour = (s.scannedAt.getUTCHours() + 1) % 24; // Africa/Lagos (WAT, UTC+1)
        bucket.hours.set(hour, (bucket.hours.get(hour) || 0) + 1);

        const title = labelById.get(s.qrLinkId);
        if (title) {
          bucket.labels.set(title, (bucket.labels.get(title) || 0) + 1);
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
      const topCountryEntry = Array.from(b.countries.entries())
        .filter(([c]) => (countryTotals.get(c) || 0) >= PRIVACY_FLOOR_MIN_SCANS)
        .sort((x, y) => y[1] - x[1])[0];
      const topLabelEntry = Array.from(b.labels.entries()).sort((x, y) => y[1] - x[1])[0];

      return {
        date,
        scans: b.scans,
        uniqueVisitors: b.uniques,
        topCountry: topCountryEntry?.[0],
        topDevice: pickTopDevice(b.devices),
        peakHour: pickPeakHour(b.hours),
        topLinkLabel: topLabelEntry?.[0],
      };
    });

  const latestPlatformTheme = await prisma.wrappedDocument
    .findFirst({
      where: { scope: 'platform', status: 'published', publicShareEnabled: true, revokedAt: null },
      orderBy: { publishedAt: 'desc' },
      select: { themeJson: true },
    })
    .catch(() => null);

  const story = composeWrappedStory(periodLabel, rollups);
  if (latestPlatformTheme?.themeJson && typeof latestPlatformTheme.themeJson === 'object') {
    story.theme = latestPlatformTheme.themeJson as Partial<WrappedThemeConfig>;
  }
  return <WrappedStoryPlayer story={story} showAnalyticsLink={true} />;
}
