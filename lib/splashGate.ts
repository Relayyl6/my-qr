/**
 * Synchronous pre-hydration gate script for the Product Tour 10-second boot splash.
 * Runs BEFORE React paints a single frame so:
 *  - Direct visits, bookmarks, new tabs, or reloads after 1 hour show the splash on Frame 0.
 *  - Visits from Workspace/internal pages (`?from=workspace` or same-origin non-tour referrer)
 *    skip instantaneously with zero flash and do NOT reset the 1-hour cooldown.
 *  - `?splash=1` forces the splash immediately for preview/QA.
 */
export const TOUR_SPLASH_STORAGE_KEY = 'dqr_tour_splash_ts_v2';
export const TOUR_SPLASH_COOLDOWN_MS = 3_600_000; // 1 hour

export const TOUR_SPLASH_GATE_SCRIPT = `
(function(){
  try {
    var root = document.documentElement;
    var params = new URLSearchParams(window.location.search);
    if (params.get('splash') === '1') {
      root.setAttribute('data-dqr-tour-splash', 'show');
      return;
    }
    var ref = document.referrer || '';
    var sameOriginInternal =
      ref.indexOf(window.location.origin) === 0 &&
      ref.indexOf('/product-tour') === -1 &&
      ref !== window.location.origin + '/' &&
      ref !== window.location.origin;
    var fromWorkspace = params.get('from') === 'workspace' || window.location.hash.indexOf('workspace') !== -1;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || fromWorkspace || sameOriginInternal) {
      root.setAttribute('data-dqr-tour-splash', 'skip');
      return;
    }
    var key = '${TOUR_SPLASH_STORAGE_KEY}';
    var last = Number(localStorage.getItem(key) || '0');
    if (last > 0 && (Date.now() - last) < ${TOUR_SPLASH_COOLDOWN_MS}) {
      root.setAttribute('data-dqr-tour-splash', 'skip');
      return;
    }
    root.setAttribute('data-dqr-tour-splash', 'show');
    localStorage.setItem(key, String(Date.now()));
  } catch (e) {
    document.documentElement.setAttribute('data-dqr-tour-splash', 'skip');
  }
})();
`;
