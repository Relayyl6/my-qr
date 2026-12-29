import { RuleCondition } from "./types";

export interface RequestEvaluationContext {
  userAgent: string;
  country?: string | null;
  referrer?: string | null;
  acceptLanguage?: string | null;
  now?: Date;
}

export function detectDevice(userAgent: string): "ios" | "android" | "desktop" {
  const ua = userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/android/.test(ua)) return "android";
  return "desktop";
}

export function evaluateCondition(
  condition: RuleCondition,
  ctx: RequestEvaluationContext
): boolean {
  switch (condition.type) {
    case "device": {
      const dev = detectDevice(ctx.userAgent);
      const target = (condition as any).value || (condition as any).device;
      return dev === target;
    }
    case "country": {
      if (!ctx.country) return false;
      return ctx.country.toUpperCase() === condition.value.toUpperCase();
    }
    case "timeRange": {
      const now = ctx.now || new Date();
      const currentHour = now.getUTCHours();
      if (condition.startHour <= condition.endHour) {
        return currentHour >= condition.startHour && currentHour < condition.endHour;
      } else {
        // Spans midnight, e.g. 22:00 to 04:00
        return currentHour >= condition.startHour || currentHour < condition.endHour;
      }
    }
    case "schedule": {
      const now = ctx.now || new Date();
      const timezone = condition.timezone || "UTC";

      let currentDay = now.getUTCDay();
      let currentHour = now.getUTCHours();
      let currentMinute = now.getUTCMinutes();

      try {
        const parts = new Intl.DateTimeFormat("en-US", {
          timeZone: timezone,
          weekday: "short",
          hour: "numeric",
          minute: "numeric",
          hour12: false,
        }).formatToParts(now);

        const weekdayStr = parts.find((p) => p.type === "weekday")?.value?.toLowerCase() || "";
        const dayMap: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
        if (weekdayStr && dayMap[weekdayStr.slice(0, 3)] !== undefined) {
          currentDay = dayMap[weekdayStr.slice(0, 3)];
        }
        const hourVal = parseInt(parts.find((p) => p.type === "hour")?.value || "0", 10);
        const minVal = parseInt(parts.find((p) => p.type === "minute")?.value || "0", 10);
        currentHour = hourVal === 24 ? 0 : hourVal;
        currentMinute = minVal;
      } catch {
        // Fallback to UTC on invalid timezone
      }

      // Check Day of Week (0 = Sun, 1 = Mon, ..., 6 = Sat)
      if (condition.daysOfWeek && condition.daysOfWeek.length > 0) {
        if (!condition.daysOfWeek.includes(currentDay)) {
          return false;
        }
      }

      // Parse Start and End Times (HH:mm)
      const parseMinutes = (timeStr: string) => {
        const [h, m] = (timeStr || "00:00").split(":").map(Number);
        return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
      };

      const startMins = parseMinutes(condition.startTime);
      const endMins = parseMinutes(condition.endTime);
      const nowMins = currentHour * 60 + currentMinute;

      if (startMins <= endMins) {
        return nowMins >= startMins && nowMins < endMins;
      } else {
        // Spans midnight: e.g. 19:00 to 02:00
        return nowMins >= startMins || nowMins < endMins;
      }
    }
    case "language": {
      if (!ctx.acceptLanguage) return false;
      return ctx.acceptLanguage.toLowerCase().includes(condition.value.toLowerCase());
    }
    case "referrer": {
      if (!ctx.referrer) return false;
      return ctx.referrer.toLowerCase().includes(condition.contains.toLowerCase());
    }
    default:
      return false;
  }
}

export interface StoredRoutingRule {
  id: string;
  priority: number;
  conditions: any; // JSON
  destination: string;
  label?: string | null;
}

/**
 * Normalizes legacy/API object-form routing conditions into canonical RuleCondition[]
 * so rules created via REST API v1, AI Routing Designer, or UI all evaluate identically.
 */
export function normalizeRuleConditions(raw: unknown): RuleCondition[] {
  if (Array.isArray(raw)) {
    return raw.filter((c): c is RuleCondition => Boolean(c && typeof c === 'object'));
  }
  if (!raw || typeof raw !== 'object') return [];
  const obj = raw as Record<string, unknown>;
  const out: RuleCondition[] = [];
  const timezone =
    typeof obj.timezone === 'string'
      ? obj.timezone
      : typeof obj.tz === 'string'
      ? obj.tz
      : 'UTC';
  const toDevice = (v: string): 'ios' | 'android' | 'desktop' | null =>
    v === 'ios' || v === 'android' || v === 'desktop' ? v : null;

  if (typeof obj.device === 'string' && obj.device.trim()) {
    const dev = obj.device.trim().toLowerCase();
    if (dev === 'mobile') {
      out.push({ type: 'device', value: 'ios,android' as 'ios' });
    } else {
      const valid = toDevice(dev);
      if (valid) out.push({ type: 'device', value: valid });
    }
  }
  if (typeof obj.os === 'string' && obj.os.trim()) {
    const valid = toDevice(obj.os.trim().toLowerCase());
    if (valid) out.push({ type: 'device', value: valid });
  }
  if (typeof obj.country === 'string' && obj.country.trim()) {
    out.push({ type: 'country', value: obj.country.trim().toUpperCase() });
  } else if (Array.isArray(obj.countries) && obj.countries.length > 0) {
    out.push({
      type: 'country',
      value: obj.countries
        .map((c) => String(c).trim().toUpperCase())
        .filter(Boolean)
        .join(','),
    });
  }
  if (Array.isArray(obj.hours) && obj.hours.length === 2) {
    const [s, e] = obj.hours.map(Number);
    if (Number.isFinite(s) && Number.isFinite(e)) {
      out.push({ type: 'timeRange', startHour: s, endHour: e });
    }
  } else if (obj.startHour !== undefined && obj.endHour !== undefined) {
    const s = Number(obj.startHour);
    const e = Number(obj.endHour);
    if (Number.isFinite(s) && Number.isFinite(e)) {
      out.push({ type: 'timeRange', startHour: s, endHour: e });
    }
  }
  if (Array.isArray(obj.days) && obj.days.length > 0) {
    out.push({
      type: 'schedule',
      daysOfWeek: obj.days.map(Number).filter(Number.isFinite),
      startTime: typeof obj.startTime === 'string' ? obj.startTime : '00:00',
      endTime: typeof obj.endTime === 'string' ? obj.endTime : '23:59',
      timezone,
    });
  }
  if (typeof obj.referrer === 'string' && obj.referrer.trim()) {
    out.push({ type: 'referrer', contains: obj.referrer.trim() });
  }
  if (typeof obj.language === 'string' && obj.language.trim()) {
    out.push({ type: 'language', value: obj.language.trim() });
  }
  return out;
}

export function evaluateRules(
  rules: StoredRoutingRule[],
  fallbackDestination: string,
  ctx: RequestEvaluationContext
): { destination: string; ruleFiredId: string | null; matchedRule: StoredRoutingRule | null } {
  // Sort rules descending by priority (higher priority evaluated first)
  const sorted = [...rules].sort((a, b) => b.priority - a.priority);

  for (const rule of sorted) {
    const rawConditions = normalizeRuleConditions(rule.conditions);
    // All conditions must pass (AND)
    const matchesAll = rawConditions.every((cond: RuleCondition) => {
      if (cond.type === 'device' && typeof cond.value === 'string' && cond.value.includes(',')) {
        const detected = detectDevice(ctx.userAgent);
        return cond.value
          .split(',')
          .some((v) => v.trim().toLowerCase() === detected);
      }
      if (cond.type === 'country' && typeof cond.value === 'string' && cond.value.includes(',')) {
        const cc = ctx.country?.toUpperCase() || '';
        return Boolean(cc) && cond.value.split(',').some((v) => v.trim().toUpperCase() === cc);
      }
      return evaluateCondition(cond, ctx);
    });

    if (matchesAll && rawConditions.length > 0) {
      return {
        destination: rule.destination,
        ruleFiredId: rule.id,
        matchedRule: rule,
      };
    }
  }

  return {
    destination: fallbackDestination,
    ruleFiredId: null,
    matchedRule: null,
  };
}
