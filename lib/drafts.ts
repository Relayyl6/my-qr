'use client';

export type DraftToolKind =
  | 'qr_link'
  | 'vcard'
  | 'shortener'
  | 'menu'
  | 'wifi'
  | 'mailing'
  | 'routing'
  | 'qr_art'
  | 'landing_page'
  | 'export';

export interface StoredDraftEnvelope<T = any> {
  tool: DraftToolKind;
  itemId?: string;
  section?: string;
  updatedAt: string;
  payload: T;
}

const DRAFT_STORAGE_KEY = 'dqr_pending_drafts_v1';
const ACTIVE_RETURN_KEY = 'dqr_active_draft_return_v1';

export function savePendingDraft<T = any>(draft: Omit<StoredDraftEnvelope<T>, 'updatedAt'>) {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    const map: Record<string, StoredDraftEnvelope> = raw ? JSON.parse(raw) : {};
    const entryKey = draft.itemId ? `${draft.tool}:${draft.itemId}` : draft.tool;
    map[entryKey] = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(map));
    if (draft.section) {
      window.localStorage.setItem(
        ACTIVE_RETURN_KEY,
        JSON.stringify({
          tool: draft.tool,
          itemId: draft.itemId || null,
          section: draft.section,
          returnTo: `/#workspace?section=${encodeURIComponent(draft.section)}${
            draft.itemId ? `&draftId=${encodeURIComponent(draft.itemId)}` : ''
          }`,
        })
      );
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function loadPendingDraft<T = any>(tool: DraftToolKind, itemId?: string): StoredDraftEnvelope<T> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const map: Record<string, StoredDraftEnvelope<T>> = JSON.parse(raw);
    const key = itemId ? `${tool}:${itemId}` : tool;
    return map[key] || null;
  } catch {
    return null;
  }
}

export function clearPendingDraft(tool: DraftToolKind, itemId?: string) {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return;
    const map: Record<string, StoredDraftEnvelope> = JSON.parse(raw);
    const key = itemId ? `${tool}:${itemId}` : tool;
    delete map[key];
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

export function getActiveDraftReturnTarget(): {
  tool: DraftToolKind;
  itemId?: string | null;
  section: string;
  returnTo: string;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_RETURN_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearActiveDraftReturnTarget() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ACTIVE_RETURN_KEY);
  } catch {}
}

export function buildPricingUpgradeUrl(options?: {
  plan?: string;
  returnTo?: string;
}): string {
  const params = new URLSearchParams();
  if (options?.plan) params.set('plan', options.plan);
  if (options?.returnTo) params.set('returnTo', options.returnTo);
  const qs = params.toString();
  return qs ? `/pricing?${qs}` : '/pricing';
}
