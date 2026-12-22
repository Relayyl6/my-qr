import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import {
  composeWrappedStory,
  type DailyScanRollup,
  type WrappedStory,
} from '@/lib/wrapped/compose';
import WrappedStoryPlayer from '@/components/WrappedStoryPlayer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'DynamicQR Wrapped',
  robots: { index: false, follow: false }, // Workstream J4: noindex by default
};

const PRIVACY_FLOOR_MIN_SCANS = 5;

export default async function WrappedStoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug || '2026');
  const periodLabel = slug.replace(/-/g, ' ').toUpperCase();
  const user = await getCurrentUser().catch(() => null);

  // Workstream J1/J4: Read immutable pre-computed WrappedDocument snapshot first.
  const doc = await prisma.wrappedDocument
    .findUnique({ where: { slug } })
    .catch(() => null);

  if (doc) {
    const isOwner = Boolean(user && doc.workspaceId && user.activeWorkspaceId === doc.workspaceId);
    const isReadable =
      isOwner ||
      (doc.status === 'published' && doc.publicShareEnabled && !doc.revokedAt);

    if (!isReadable) {
      notFound();
    }

    if (Array.isArray(doc.slidesJson)) {
      const redactLocations = Boolean(!doc.showLocationsPublic && !isOwner);
      const rawSlides = doc.slidesJson as unknown as WrappedStory['slides'];
      const slides = rawSlides
        .filter((slide) => !(redactLocations && slide.kind === 'top_country'))
        .map((slide) =>
          doc.hideLabelsPublic && !isOwner && slide.subcopy
            ? { ...slide, subcopy: slide.subcopy.replace(/'[^']+'/g, 'your top link') }
            : slide
        );

      const story: WrappedStory = {
        periodLabel: doc.periodLabel || periodLabel,
        totalScans: doc.totalScans,
        slides,
      };

      return <WrappedStoryPlayer story={story} />;
    }
  }

  // Fallback: read from pre-aggregated DailyScanRollup rows (never raw 50,000-row Scan scans).
  const yearMatch = slug.match(/\b(20\d{2})\b/);
  const targetYear = yearMatch ? Number(yearMatch[1]) : new Date().getUTCFullYear();
  const startKey = `${targetYear}-01-01`;
  const endKey = `${targetYear}-12-31`;

  const dbRollups = await prisma.dailyScanRollup
    .findMany({
      where: {
        lagosDate: { gte: startKey, lte: endKey },
        ...(user?.activeWorkspaceId ? { workspaceId: user.activeWorkspaceId } : {}),
      },
      orderBy: { lagosDate: 'asc' },
      take: 2000,
    })
    .catch(() => []);

  const dayBuckets = new Map<
    string,
    { scans: number; uniques: number; countries: Map<string, number>; labels: Map<string, number> }
  >();

  for (const r of dbRollups) {
    let bucket = dayBuckets.get(r.lagosDate);
    if (!bucket) {
      bucket = { scans: 0, uniques: 0, countries: new Map(), labels: new Map() };
      dayBuckets.set(r.lagosDate, bucket);
    }
    bucket.scans += r.totalScans;
    bucket.uniques += r.uniqueVisitors;

    const countryMap = (r.byCountry || {}) as Record<string, number>;
    for (const [code, cnt] of Object.entries(countryMap)) {
      bucket.countries.set(code.toUpperCase(), (bucket.countries.get(code.toUpperCase()) || 0) + Number(cnt || 0));
    }
    if (user && r.sourceTitle) {
      bucket.labels.set(r.sourceTitle, (bucket.labels.get(r.sourceTitle) || 0) + r.totalScans);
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
        topLinkLabel: topLabelEntry?.[0],
      };
    });

  const story = composeWrappedStory(periodLabel, rollups);
  return <WrappedStoryPlayer story={story} />;
}
