// lib/sidebarScroll.ts — Race-free scroll position persistence for the Workspace sidebar

const STORAGE_KEY = 'dynamicqr_sidebar_scroll';
let memoryScrollTop = 0;

export function readSidebarScrollTop(): number {
  if (typeof window === 'undefined') return 0;
  if (memoryScrollTop > 0) return memoryScrollTop;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    const val = raw ? Number(raw) : 0;
    if (Number.isFinite(val) && val > 0) {
      memoryScrollTop = val;
      return val;
    }
  } catch {}
  return 0;
}

export function writeSidebarScrollTop(scrollTop: number): void {
  if (typeof window === 'undefined') return;
  const safe = Number.isFinite(scrollTop) && scrollTop >= 0 ? Math.round(scrollTop) : 0;
  memoryScrollTop = safe;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, String(safe));
  } catch {}
}

export function restoreSidebarScroll(el: HTMLElement | null): void {
  if (!el) return;
  const target = readSidebarScrollTop();
  if (target > 0) {
    el.scrollTop = target;
  }
}
