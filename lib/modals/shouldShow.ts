/**
 * Pure modal display eligibility evaluator (Workstream O7).
 * Never shows on excluded routes, never shows exit_intent on touch devices,
 * never shows while typing or after a link/draft was created in the session,
 * and never shows ended/paused promos.
 */

export type ModalTrigger =
  | { kind: 'manual' }
  | { kind: 'delay'; ms: number }
  | { kind: 'scroll_depth'; pct: number }
  | { kind: 'exit_intent'; minTimeOnPageMs: number };

export interface SiteModalRuleConfig {
  id: string;
  variant: 'promo' | 'try_free';
  trigger: ModalTrigger;
  audience: 'anonymous' | 'authenticated' | 'all';
  routes: { include: string[]; exclude: string[] };
  frequency: { cooldownDays: number; maxPerSession: number };
  status: 'draft' | 'active' | 'paused';
  promoActive?: boolean;
  promoEndsAt?: string | null;
}

export interface SiteModalRuntimeState {
  pathname: string;
  isAuthenticated: boolean;
  isFinePointer: boolean;
  timeOnPageMs: number;
  scrollDepthPct: number;
  inputFocusedOrRecentlyTyped: boolean;
  createdLinkThisSession: boolean;
  dismissedAnyModalThisSession: boolean;
  shownThisSessionCount: number;
  lastDismissedAtMs: number | null;
  saveDataEnabled: boolean;
  nowMs: number;
}

const DEFAULT_EXCLUDED_PREFIXES = ['/checkout', '/billing', '/login', '/signup', '/admin', '/bio', '/wrapped', '/c/', '/m/', '/w/', '/p/'];

export function shouldShowSiteModal(
  config: SiteModalRuleConfig,
  state: SiteModalRuntimeState
): boolean {
  if (config.status !== 'active') return false;
  if (state.saveDataEnabled) return false;
  if (state.inputFocusedOrRecentlyTyped) return false;
  if (state.createdLinkThisSession) return false;
  if (state.dismissedAnyModalThisSession) return false;
  if (state.shownThisSessionCount >= config.frequency.maxPerSession) return false;

  if (config.audience === 'anonymous' && state.isAuthenticated) return false;
  if (config.audience === 'authenticated' && !state.isAuthenticated) return false;

  if (config.variant === 'promo') {
    if (config.promoActive === false) return false;
    if (config.promoEndsAt && Date.parse(config.promoEndsAt) < state.nowMs) return false;
  }

  const allExcludes = [...DEFAULT_EXCLUDED_PREFIXES, ...config.routes.exclude];
  if (allExcludes.some((prefix) => state.pathname.startsWith(prefix))) {
    return false;
  }
  if (
    config.routes.include.length > 0 &&
    !config.routes.include.some((prefix) => state.pathname === prefix || state.pathname.startsWith(prefix))
  ) {
    return false;
  }

  if (state.lastDismissedAtMs !== null && config.frequency.cooldownDays > 0) {
    const cooldownMs = config.frequency.cooldownDays * 86_400_000;
    if (state.nowMs - state.lastDismissedAtMs < cooldownMs) return false;
  }

  switch (config.trigger.kind) {
    case 'manual':
      return true;
    case 'delay':
      return state.timeOnPageMs >= config.trigger.ms;
    case 'scroll_depth':
      return state.scrollDepthPct >= config.trigger.pct;
    case 'exit_intent':
      // Pointer devices only — never on touch
      return state.isFinePointer && state.timeOnPageMs >= config.trigger.minTimeOnPageMs;
  }
}
