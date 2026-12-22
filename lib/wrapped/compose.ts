// lib/wrapped/compose.ts — Composable Wrapped story slide generator (Workstream J)

export interface DailyScanRollup {
  date: string; // YYYY-MM-DD
  scans: number;
  uniqueVisitors: number;
  topCountry?: string;
  topDevice?: 'ios' | 'android' | 'desktop';
  topLinkLabel?: string;
}

export interface WrappedSlide {
  id: string;
  kind: 'intro' | 'total_scans' | 'peak_day' | 'top_country' | 'device_split' | 'outro';
  eyebrow: string;
  headline: string;
  metric?: string;
  subcopy: string;
}

export interface WrappedStory {
  periodLabel: string;
  totalScans: number;
  slides: WrappedSlide[];
}

export function composeWrappedStory(
  periodLabel: string,
  rollups: DailyScanRollup[]
): WrappedStory {
  const totalScans = rollups.reduce((acc, r) => acc + Math.max(0, r.scans), 0);
  const totalUnique = rollups.reduce((acc, r) => acc + Math.max(0, r.uniqueVisitors), 0);

  const slides: WrappedSlide[] = [
    {
      id: 'intro',
      kind: 'intro',
      eyebrow: 'DynamicQR Wrapped',
      headline: `Your ${periodLabel} in scans`,
      subcopy:
        totalScans > 0
          ? 'Every scan, tap, and redirect captured across your live QR codes.'
          : 'Publish your first live QR code to unlock your interactive Wrapped story.',
    },
  ];

  if (totalScans === 0) {
    return { periodLabel, totalScans: 0, slides };
  }

  slides.push({
    id: 'total_scans',
    kind: 'total_scans',
    eyebrow: 'Total Reach',
    headline: 'People showed up',
    metric: totalScans.toLocaleString('en-US'),
    subcopy: `Across ${totalUnique.toLocaleString('en-US')} unique visitors in ${periodLabel}.`,
  });

  // Peak day
  const peak = rollups.reduce<DailyScanRollup | null>(
    (best, row) => (!best || row.scans > best.scans ? row : best),
    null
  );
  if (peak && peak.scans > 0) {
    slides.push({
      id: 'peak_day',
      kind: 'peak_day',
      eyebrow: 'Peak Momentum',
      headline: `Your biggest day was ${peak.date}`,
      metric: `${peak.scans.toLocaleString('en-US')} scans`,
      subcopy: peak.topLinkLabel
        ? `Led by "${peak.topLinkLabel}".`
        : 'Your highest single-day engagement spike.',
    });
  }

  // Top country
  const countryTotals = new Map<string, number>();
  for (const r of rollups) {
    if (r.topCountry) {
      countryTotals.set(r.topCountry, (countryTotals.get(r.topCountry) || 0) + r.scans);
    }
  }
  const topCountryEntry = Array.from(countryTotals.entries()).sort((a, b) => b[1] - a[1])[0];
  if (topCountryEntry) {
    slides.push({
      id: 'top_country',
      kind: 'top_country',
      eyebrow: 'Top Region',
      headline: `${topCountryEntry[0]} led your audience`,
      metric: `${Math.round((topCountryEntry[1] / totalScans) * 100)}%`,
      subcopy: 'Share of attributed scans from your leading country.',
    });
  }

  slides.push({
    id: 'outro',
    kind: 'outro',
    eyebrow: 'Share Your Story',
    headline: 'Ready for the next milestone',
    subcopy: 'Export a crisp share card or jump into full analytics.',
  });

  return { periodLabel, totalScans, slides };
}
