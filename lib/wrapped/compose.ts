// lib/wrapped/compose.ts — Composable 13-slide, 7-archetype Wrapped story generator (Workstream J)

export interface DailyScanRollup {
  date: string; // YYYY-MM-DD
  scans: number;
  uniqueVisitors: number;
  topCountry?: string;
  topDevice?: 'ios' | 'android' | 'desktop';
  topLinkLabel?: string;
  peakHour?: number; // 0..23
}

export type WrappedSlideKind =
  | 'intro'
  | 'total_scans'
  | 'peak_day'
  | 'peak_hour'
  | 'top_link'
  | 'top_country'
  | 'device_split'
  | 'repeat_rate'
  | 'streak'
  | 'busiest_month'
  | 'growth'
  | 'archetype'
  | 'custom'
  | 'outro';

export type WrappedThemeId =
  | 'emerald_pulse'
  | 'spotify_acid'
  | 'sunset_heat'
  | 'cyber_cobalt'
  | 'editorial_ivory'
  | 'monochrome_gold';

export type WrappedPattern = 'aurora' | 'grid' | 'waves' | 'orbs' | 'minimal';
export type WrappedTypography = 'bold' | 'editorial' | 'mono';
export type WrappedSlideLayout =
  | 'poster_hero'
  | 'giant_watermark'
  | 'split_stat'
  | 'diagonal_ticker'
  | 'ring_spotlight'
  | 'bar_race';

export const WRAPPED_SLIDE_LAYOUTS: readonly WrappedSlideLayout[] = [
  'poster_hero',
  'giant_watermark',
  'split_stat',
  'diagonal_ticker',
  'ring_spotlight',
  'bar_race',
] as const;

export function resolveSlideLayout(
  slide: Pick<WrappedSlide, 'id' | 'kind' | 'layout' | 'chartBars'>,
  index: number,
  seed = 0
): WrappedSlideLayout {
  if (slide.layout && WRAPPED_SLIDE_LAYOUTS.includes(slide.layout)) {
    return slide.layout;
  }
  const hasBars = Boolean(slide.chartBars && slide.chartBars.length > 0);
  const str = `${slide.id}:${slide.kind}:${index}:${seed}`;
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const unsigned = h >>> 0;
  if (hasBars && unsigned % 2 === 0) return 'bar_race';
  if (slide.kind === 'intro') return seed % 2 === 0 ? 'poster_hero' : 'diagonal_ticker';
  if (slide.kind === 'archetype') return seed % 2 === 0 ? 'ring_spotlight' : 'diagonal_ticker';
  const pool = WRAPPED_SLIDE_LAYOUTS;
  const pickIdx = (unsigned + index * 3 + seed) % pool.length;
  return pool[pickIdx];
}

export interface WrappedThemePreset {
  id: WrappedThemeId;
  name: string;
  tagline: string;
  bgGradient: [string, string, string];
  accent: string;
  accentSecondary: string;
  textPrimary: string;
  textMuted: string;
  cardSurface: string;
  isLight?: boolean;
}

export const WRAPPED_THEMES: Record<WrappedThemeId, WrappedThemePreset> = {
  emerald_pulse: {
    id: 'emerald_pulse',
    name: 'Emerald Pulse',
    tagline: 'Deep obsidian with kinetic emerald glow',
    bgGradient: ['#06110B', '#0D261A', '#050806'],
    accent: '#34D399',
    accentSecondary: '#10B981',
    textPrimary: '#FFFFFF',
    textMuted: 'rgba(255,255,255,0.72)',
    cardSurface: 'rgba(255,255,255,0.06)',
  },
  spotify_acid: {
    id: 'spotify_acid',
    name: 'Kinetic Acid',
    tagline: 'Electric lime & neon magenta festival contrast',
    bgGradient: ['#0B0B0F', '#1A0F2E', '#081C15'],
    accent: '#C7FF00',
    accentSecondary: '#FF4FD8',
    textPrimary: '#FFFFFF',
    textMuted: 'rgba(255,255,255,0.78)',
    cardSurface: 'rgba(199,255,0,0.08)',
  },
  sunset_heat: {
    id: 'sunset_heat',
    name: 'Lagos Sunset',
    tagline: 'Warm coral flame into midnight velvet',
    bgGradient: ['#1E0B10', '#5E1824', '#160B18'],
    accent: '#FB923C',
    accentSecondary: '#F43F5E',
    textPrimary: '#FFFFFF',
    textMuted: 'rgba(255,255,255,0.78)',
    cardSurface: 'rgba(251,146,60,0.09)',
  },
  cyber_cobalt: {
    id: 'cyber_cobalt',
    name: 'Cobalt Neon',
    tagline: 'Midnight indigo with electric cyan & violet',
    bgGradient: ['#070B1E', '#132056', '#0A091C'],
    accent: '#38BDF8',
    accentSecondary: '#A78BFA',
    textPrimary: '#FFFFFF',
    textMuted: 'rgba(255,255,255,0.76)',
    cardSurface: 'rgba(56,189,248,0.09)',
  },
  editorial_ivory: {
    id: 'editorial_ivory',
    name: 'Editorial Paper',
    tagline: 'Warm magazine stock with crisp obsidian ink',
    bgGradient: ['#F8F5EE', '#EFECE2', '#F4F1E8'],
    accent: '#1F6A4A',
    accentSecondary: '#D97706',
    textPrimary: '#11140F',
    textMuted: 'rgba(17,20,15,0.68)',
    cardSurface: 'rgba(17,20,15,0.05)',
    isLight: true,
  },
  monochrome_gold: {
    id: 'monochrome_gold',
    name: 'Noir Gold',
    tagline: 'Pitch black showcase with champagne gold',
    bgGradient: ['#090909', '#1A160E', '#070707'],
    accent: '#F5C451',
    accentSecondary: '#E5E7EB',
    textPrimary: '#FFFFFF',
    textMuted: 'rgba(255,255,255,0.72)',
    cardSurface: 'rgba(245,196,81,0.08)',
  },
};

export interface WrappedThemeConfig {
  themeId: WrappedThemeId;
  pattern: WrappedPattern;
  typography: WrappedTypography;
  customAccent?: string;
  slideDurationMs: number;
  brandName: string;
  ctaLabel?: string;
  ctaUrl?: string;
  showPercentileBadge: boolean;
  showQrWatermark: boolean;
}

export const DEFAULT_WRAPPED_THEME: WrappedThemeConfig = {
  themeId: 'emerald_pulse',
  pattern: 'aurora',
  typography: 'bold',
  slideDurationMs: 5500,
  brandName: 'DynamicQR',
  ctaLabel: 'Open Analytics',
  ctaUrl: '/analytics',
  showPercentileBadge: true,
  showQrWatermark: true,
};

export function resolveWrappedTheme(input?: Partial<WrappedThemeConfig> | null): {
  config: WrappedThemeConfig;
  preset: WrappedThemePreset;
} {
  const themeId: WrappedThemeId =
    input?.themeId && input.themeId in WRAPPED_THEMES
      ? input.themeId
      : DEFAULT_WRAPPED_THEME.themeId;
  const basePreset = WRAPPED_THEMES[themeId];
  const customAccent =
    typeof input?.customAccent === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.customAccent.trim())
      ? input.customAccent.trim()
      : undefined;

  const config: WrappedThemeConfig = {
    themeId,
    pattern:
      input?.pattern && ['aurora', 'grid', 'waves', 'orbs', 'minimal'].includes(input.pattern)
        ? input.pattern
        : DEFAULT_WRAPPED_THEME.pattern,
    typography:
      input?.typography && ['bold', 'editorial', 'mono'].includes(input.typography)
        ? input.typography
        : DEFAULT_WRAPPED_THEME.typography,
    customAccent,
    slideDurationMs:
      typeof input?.slideDurationMs === 'number' && input.slideDurationMs >= 2500 && input.slideDurationMs <= 12000
        ? input.slideDurationMs
        : DEFAULT_WRAPPED_THEME.slideDurationMs,
    brandName: (input?.brandName || DEFAULT_WRAPPED_THEME.brandName).trim().slice(0, 48) || 'DynamicQR',
    ctaLabel: typeof input?.ctaLabel === 'string' ? input.ctaLabel.trim().slice(0, 48) : DEFAULT_WRAPPED_THEME.ctaLabel,
    ctaUrl: typeof input?.ctaUrl === 'string' ? input.ctaUrl.trim().slice(0, 240) : DEFAULT_WRAPPED_THEME.ctaUrl,
    showPercentileBadge: input?.showPercentileBadge !== false,
    showQrWatermark: input?.showQrWatermark !== false,
  };

  return {
    config,
    preset: customAccent ? { ...basePreset, accent: customAccent } : basePreset,
  };
}

export type WrappedArchetypeId =
  | 'night_owl'
  | 'weekend_warrior'
  | 'mobile_native'
  | 'global_connector'
  | 'steady_builder'
  | 'launch_sprinter'
  | 'community_anchor';

export interface WrappedArchetype {
  id: WrappedArchetypeId;
  title: string;
  tagline: string;
  evidence: string[];
}

export interface WrappedChartBar {
  label: string;
  value: number;
  displayValue?: string;
}

export interface WrappedSlide {
  id: string;
  kind: WrappedSlideKind;
  eyebrow: string;
  headline: string;
  metric?: string;
  subcopy: string;
  evidence?: string[];
  badge?: string;
  hidden?: boolean;
  ctaLabel?: string;
  ctaUrl?: string;
  chartBars?: WrappedChartBar[];
  layout?: WrappedSlideLayout;
}

export interface WrappedStory {
  periodLabel: string;
  totalScans: number;
  uniqueVisitors?: number;
  archetype?: WrappedArchetype;
  theme?: Partial<WrappedThemeConfig>;
  shareSlug?: string;
  slides: WrappedSlide[];
}

export const WRAPPED_ARCHETYPES: Record<WrappedArchetypeId, { title: string; tagline: string }> = {
  night_owl: {
    title: 'The Night Owl',
    tagline: 'Your audience comes alive after sunset.',
  },
  weekend_warrior: {
    title: 'The Weekend Warrior',
    tagline: 'Saturday and Sunday carry your biggest waves.',
  },
  mobile_native: {
    title: 'Mobile-First Magnet',
    tagline: 'Almost every scan happens straight from a phone camera.',
  },
  global_connector: {
    title: 'Global Connector',
    tagline: 'Your printed codes travel across borders.',
  },
  steady_builder: {
    title: 'The Steady Builder',
    tagline: 'Consistent daily scans compound week after week.',
  },
  launch_sprinter: {
    title: 'Launch Sprinter',
    tagline: 'High-impact campaign days drive explosive spikes.',
  },
  community_anchor: {
    title: 'Community Anchor',
    tagline: 'Repeat visitors keep scanning back for more.',
  },
};

function computeLongestStreak(dates: string[]): number {
  if (dates.length === 0) return 0;
  const sorted = Array.from(new Set(dates)).sort();
  let best = 1;
  let cur = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = Date.parse(`${sorted[i - 1]}T00:00:00Z`);
    const next = Date.parse(`${sorted[i]}T00:00:00Z`);
    if (next - prev === 86_400_000) {
      cur += 1;
      if (cur > best) best = cur;
    } else {
      cur = 1;
    }
  }
  return best;
}

export function deriveWrappedArchetype(rollups: DailyScanRollup[]): WrappedArchetype {
  const totalScans = rollups.reduce((a, r) => a + Math.max(0, r.scans), 0);
  const totalUnique = rollups.reduce((a, r) => a + Math.max(0, r.uniqueVisitors), 0);
  const countries = new Set(rollups.map((r) => r.topCountry).filter(Boolean));
  const weekendScans = rollups
    .filter((r) => {
      const dow = new Date(`${r.date}T12:00:00Z`).getUTCDay();
      return dow === 0 || dow === 6;
    })
    .reduce((a, r) => a + r.scans, 0);
  const nightScans = rollups
    .filter((r) => typeof r.peakHour === 'number' && (r.peakHour >= 20 || r.peakHour < 4))
    .reduce((a, r) => a + r.scans, 0);
  const mobileScans = rollups
    .filter((r) => r.topDevice === 'ios' || r.topDevice === 'android')
    .reduce((a, r) => a + r.scans, 0);
  const peak = rollups.reduce((m, r) => Math.max(m, r.scans), 0);
  const streak = computeLongestStreak(rollups.filter((r) => r.scans > 0).map((r) => r.date));

  let id: WrappedArchetypeId = 'steady_builder';
  const evidence: string[] = [];

  if (countries.size >= 4) {
    id = 'global_connector';
    evidence.push(`Reached ${countries.size} countries across ${totalScans.toLocaleString('en-US')} scans.`);
  } else if (totalScans > 0 && nightScans / totalScans >= 0.45) {
    id = 'night_owl';
    evidence.push(`${Math.round((nightScans / totalScans) * 100)}% of scans peaked between 20:00 and 04:00.`);
  } else if (totalScans > 0 && weekendScans / totalScans >= 0.45) {
    id = 'weekend_warrior';
    evidence.push(`${Math.round((weekendScans / totalScans) * 100)}% of scans arrived on weekends.`);
  } else if (totalScans > 0 && peak / totalScans >= 0.5 && rollups.length >= 3) {
    id = 'launch_sprinter';
    evidence.push(`Peak day captured ${Math.round((peak / totalScans) * 100)}% of period traffic.`);
  } else if (totalUnique > 0 && totalScans / totalUnique >= 1.5) {
    id = 'community_anchor';
    evidence.push(`Average ${(totalScans / totalUnique).toFixed(1)} scans per returning visitor.`);
  } else if (totalScans > 0 && mobileScans / totalScans >= 0.75) {
    id = 'mobile_native';
    evidence.push(`${Math.round((mobileScans / totalScans) * 100)}% of top-device traffic was mobile.`);
  } else {
    id = 'steady_builder';
    evidence.push(`Longest active streak: ${streak} day${streak === 1 ? '' : 's'}.`);
  }

  return {
    id,
    title: WRAPPED_ARCHETYPES[id].title,
    tagline: WRAPPED_ARCHETYPES[id].tagline,
    evidence,
  };
}

export function composeWrappedStory(
  periodLabel: string,
  rollups: DailyScanRollup[]
): WrappedStory {
  const activeRollups = rollups.filter((r) => r.scans > 0);
  const totalScans = activeRollups.reduce((acc, r) => acc + Math.max(0, r.scans), 0);
  const totalUnique = activeRollups.reduce((acc, r) => acc + Math.max(0, r.uniqueVisitors), 0);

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
  const peak = activeRollups.reduce<DailyScanRollup | null>(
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

  // Peak hour (when available)
  const withHour = activeRollups.filter((r) => typeof r.peakHour === 'number');
  if (withHour.length > 0) {
    const hourBuckets = new Map<number, number>();
    for (const r of withHour) {
      const h = r.peakHour as number;
      hourBuckets.set(h, (hourBuckets.get(h) || 0) + r.scans);
    }
    const topH = Array.from(hourBuckets.entries()).sort((a, b) => b[1] - a[1])[0];
    if (topH) {
      slides.push({
        id: 'peak_hour',
        kind: 'peak_hour',
        eyebrow: 'Golden Hour',
        headline: `Scans peaked around ${String(topH[0]).padStart(2, '0')}:00`,
        metric: `${String(topH[0]).padStart(2, '0')}:00`,
        subcopy: 'Your strongest hourly engagement window.',
      });
    }
  }

  // Top link
  const labelTotals = new Map<string, number>();
  for (const r of activeRollups) {
    if (r.topLinkLabel) {
      labelTotals.set(r.topLinkLabel, (labelTotals.get(r.topLinkLabel) || 0) + r.scans);
    }
  }
  const sortedLinks = Array.from(labelTotals.entries()).sort((a, b) => b[1] - a[1]);
  const topLinkEntry = sortedLinks[0];
  if (topLinkEntry) {
    slides.push({
      id: 'top_link',
      kind: 'top_link',
      eyebrow: 'Most Scanned',
      badge: 'TOP PERFORMER',
      headline: topLinkEntry[0],
      metric: `${topLinkEntry[1].toLocaleString('en-US')}`,
      subcopy: 'Your top-performing QR destination this period.',
      chartBars: sortedLinks.slice(0, 4).map(([label, value]) => ({
        label,
        value,
        displayValue: `${value.toLocaleString('en-US')}`,
      })),
    });
  }

  // Top country
  const countryTotals = new Map<string, number>();
  for (const r of activeRollups) {
    if (r.topCountry) {
      countryTotals.set(r.topCountry, (countryTotals.get(r.topCountry) || 0) + r.scans);
    }
  }
  const sortedCountries = Array.from(countryTotals.entries()).sort((a, b) => b[1] - a[1]);
  const topCountryEntry = sortedCountries[0];
  if (topCountryEntry) {
    slides.push({
      id: 'top_country',
      kind: 'top_country',
      eyebrow: 'Top Region',
      badge: sortedCountries.length > 1 ? `${sortedCountries.length} COUNTRIES REACHED` : 'HOME MARKET',
      headline: `${topCountryEntry[0]} led your audience`,
      metric: `${Math.round((topCountryEntry[1] / totalScans) * 100)}%`,
      subcopy: 'Share of attributed scans from your leading country.',
      chartBars: sortedCountries.slice(0, 4).map(([label, value]) => ({
        label,
        value,
        displayValue: `${Math.round((value / totalScans) * 100)}%`,
      })),
    });
  }

  // Device split
  const deviceTotals = new Map<string, number>();
  for (const r of activeRollups) {
    if (r.topDevice) {
      deviceTotals.set(r.topDevice, (deviceTotals.get(r.topDevice) || 0) + r.scans);
    }
  }
  const sortedDevices = Array.from(deviceTotals.entries()).sort((a, b) => b[1] - a[1]);
  const topDeviceEntry = sortedDevices[0];
  if (topDeviceEntry) {
    slides.push({
      id: 'device_split',
      kind: 'device_split',
      eyebrow: 'Device Preference',
      headline: `${topDeviceEntry[0].toUpperCase()} led your camera scans`,
      metric: `${Math.round((topDeviceEntry[1] / totalScans) * 100)}%`,
      subcopy: 'Leading scanner platform across your active codes.',
      chartBars: sortedDevices.slice(0, 3).map(([label, value]) => ({
        label: label.toUpperCase(),
        value,
        displayValue: `${Math.round((value / totalScans) * 100)}%`,
      })),
    });
  }

  // Repeat engagement rate (only if repeat scans occurred)
  if (totalUnique > 0 && totalScans > totalUnique) {
    const repeatPct = Math.round(((totalScans - totalUnique) / totalScans) * 100);
    slides.push({
      id: 'repeat_rate',
      kind: 'repeat_rate',
      eyebrow: 'Returning Visitors',
      headline: 'People came back to scan again',
      metric: `${repeatPct}%`,
      subcopy: 'Repeat scans from visitors returning to your links.',
    });
  }

  // Active streak
  const streak = computeLongestStreak(activeRollups.map((r) => r.date));
  if (streak >= 2) {
    slides.push({
      id: 'streak',
      kind: 'streak',
      eyebrow: 'Consistency',
      headline: `${streak} days straight`,
      metric: `${streak}d`,
      subcopy: 'Your longest consecutive streak of active scans.',
    });
  }

  // Busiest month
  const monthTotals = new Map<string, number>();
  for (const r of activeRollups) {
    const ym = r.date.slice(0, 7);
    monthTotals.set(ym, (monthTotals.get(ym) || 0) + r.scans);
  }
  if (monthTotals.size >= 2) {
    const sortedMonths = Array.from(monthTotals.entries()).sort((a, b) => b[1] - a[1]);
    const topMonth = sortedMonths[0];
    slides.push({
      id: 'busiest_month',
      kind: 'busiest_month',
      eyebrow: 'Busiest Month',
      badge: 'PEAK MOMENTUM',
      headline: `${topMonth[0]} was your peak month`,
      metric: `${topMonth[1].toLocaleString('en-US')}`,
      subcopy: 'Total scans recorded in your strongest calendar month.',
      chartBars: Array.from(monthTotals.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(-5)
        .map(([label, value]) => ({
          label,
          value,
          displayValue: `${value.toLocaleString('en-US')}`,
        })),
    });
  }

  // Growth between first half and second half
  if (activeRollups.length >= 4) {
    const mid = Math.floor(activeRollups.length / 2);
    const firstHalf = activeRollups.slice(0, mid).reduce((a, r) => a + r.scans, 0);
    const secondHalf = activeRollups.slice(mid).reduce((a, r) => a + r.scans, 0);
    if (firstHalf > 0 && secondHalf > firstHalf) {
      const growthPct = Math.round(((secondHalf - firstHalf) / firstHalf) * 100);
      slides.push({
        id: 'growth',
        kind: 'growth',
        eyebrow: 'Momentum',
        headline: 'Your second half accelerated',
        metric: `+${growthPct}%`,
        subcopy: 'Scan growth comparing the second half of the period to the first.',
      });
    }
  }

  // Archetype slide with evidence
  const archetype = deriveWrappedArchetype(activeRollups);
  slides.push({
    id: 'archetype',
    kind: 'archetype',
    eyebrow: 'Your Creator Archetype',
    badge: 'PERSONALITY UNLOCKED',
    headline: archetype.title,
    subcopy: archetype.tagline,
    evidence: archetype.evidence,
  });

  slides.push({
    id: 'outro',
    kind: 'outro',
    eyebrow: 'Share Your Story',
    headline: 'Ready for the next milestone',
    subcopy: 'Export a crisp share card or jump into full analytics.',
  });

  return { periodLabel, totalScans, uniqueVisitors: totalUnique, archetype, slides };
}
