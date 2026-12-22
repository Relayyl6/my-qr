// lib/routing/resolveRule.ts — Pure deterministic routing rule evaluator (Workstream K)

export type DevicePlatform = 'ios' | 'android' | 'desktop';

export interface RoutingRule {
  id: string;
  label: string;
  destination: string;
  match?: {
    device?: DevicePlatform | 'any';
    /** Local hour range [startHour, endHour) in 0..23; supports overnight wrap e.g. [22, 6). */
    hours?: [number, number];
    /** ISO 3166-1 alpha-2 country codes, uppercase */
    countries?: string[];
  };
}

export interface ScanContext {
  device: DevicePlatform;
  /** Hour of day 0..23 in venue timezone */
  hour: number;
  country?: string;
}

export interface RoutingResolution {
  destination: string;
  matchedRuleId: string | null;
  matchedLabel: string;
  usedFallback: boolean;
}

function matchesHourWindow(hour: number, [start, end]: [number, number]): boolean {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (start === end) return true;
  if (start < end) {
    return h >= start && h < end;
  }
  // Overnight wrap (e.g., 22..06)
  return h >= start || h < end;
}

export function resolveRule(
  rules: RoutingRule[],
  fallbackUrl: string,
  ctx: ScanContext
): RoutingResolution {
  const normalizedCountry = ctx.country?.trim().toUpperCase();

  for (const rule of rules) {
    const cond = rule.match;
    if (!cond) {
      return {
        destination: rule.destination,
        matchedRuleId: rule.id,
        matchedLabel: rule.label,
        usedFallback: false,
      };
    }

    if (cond.device && cond.device !== 'any' && cond.device !== ctx.device) {
      continue;
    }

    if (cond.hours && !matchesHourWindow(ctx.hour, cond.hours)) {
      continue;
    }

    if (cond.countries && cond.countries.length > 0) {
      if (!normalizedCountry || !cond.countries.map((c) => c.toUpperCase()).includes(normalizedCountry)) {
        continue;
      }
    }

    return {
      destination: rule.destination,
      matchedRuleId: rule.id,
      matchedLabel: rule.label,
      usedFallback: false,
    };
  }

  return {
    destination: fallbackUrl,
    matchedRuleId: null,
    matchedLabel: 'Default destination',
    usedFallback: true,
  };
}
