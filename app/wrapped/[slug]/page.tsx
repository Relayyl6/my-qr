import { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { composeWrappedStory, type DailyScanRollup } from '@/lib/wrapped/compose';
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

  // Compute real daily rollups from persisted Scan records (scoped to current user if signed in,
  // or aggregate platform-wide totals for public platform Wrapped slugs, enforcing privacy floor >= 5).
  const user = await getCurrentUser().catch(() => null);
  const yearMatch = slug.match(/\b(20\d{2})\b/);
  const targetYear = yearMatch ? Number(yearMatch[1]) : new Date().getUTCFullYear();
  const startOfYear = new Date(Date.UTC(targetYear, 0, 1, 0, 0, 0));
  const endOfYear = new Date(Date.UTC(targetYear + 1, 0, 1, 0, 0, 0));

  const scans = await prisma.scan.findMany({
    where: {
      scannedAt: { gte: startOfYear, lt: endOfYear },
      ...(user ? { qrLink: { userId: user.id } } : {}),
    },
    select: {
      scannedAt: true,
      country: true,
      device: true,
      qrLink: { select: { label: true } },
    },
    take: 50_000,
  });

  // Aggregate into daily rollups without exposing any raw IP, UA, or visitor identifier
  const dayBuckets = new Map<
    string,
    { scans: number; countries: Map<string, number>; labels: Map<string, number> }
  >();

  for (const s of scans) {
    const dateKey = s.scannedAt.toISOString().slice(0, 10);
    let bucket = dayBuckets.get(dateKey);
    if (!bucket) {
      bucket = { scans: 0, countries: new Map(), labels: new Map() };
      dayBuckets.set(dateKey, bucket);
    }
    bucket.scans += 1;
    if (s.country) {
      const code = s.country.toUpperCase();
      bucket.countries.set(code, (bucket.countries.get(code) || 0) + 1);
    }
    if (user && s.qrLink?.label) {
      bucket.labels.set(s.qrLink.label, (bucket.labels.get(s.qrLink.label) || 0) + 1);
    }
  }

  // Enforce J4 privacy floor: suppress any country bucket with < 5 total scans across the period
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
        uniqueVisitors: b.scans,
        topCountry: topCountryEntry?.[0],
        topLinkLabel: topLabelEntry?.[0],
      };
    });

  const story = composeWrappedStory(periodLabel, rollups);

  return <WrappedStoryPlayer story={story} />;
}
