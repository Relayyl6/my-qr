export type OrderStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface StoreOrderItem {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  price?: string;
  imageUrl?: string;
  qty: number;
  lineTotalFormatted?: string;
}

export interface StoreOrderRecord {
  orderId: string;
  createdAt: string;
  updatedAt?: string;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  fulfillmentType: 'delivery' | 'pickup';
  deliveryAddress?: string | null;
  notes?: string | null;
  currency: string;
  formattedTotal: string;
  totalNumeric: number;
  itemCount: number;
  items: StoreOrderItem[];
  source?: 'storefront' | 'manual';
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  pending: {
    label: 'Pending',
    badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
    dotClass: 'bg-amber-500',
  },
  confirmed: {
    label: 'Confirmed',
    badgeClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
    dotClass: 'bg-sky-500',
  },
  completed: {
    label: 'Completed',
    badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-500',
  },
  cancelled: {
    label: 'Cancelled',
    badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30',
    dotClass: 'bg-rose-500',
  },
};

export function normalizeOrderStatus(raw: unknown): OrderStatus {
  if (raw === 'confirmed' || raw === 'completed' || raw === 'cancelled') {
    return raw;
  }
  return 'pending';
}

export function parseOrderNumericValue(raw?: string | number | null): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/,/g, '');
  const match = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) ? num : null;
}

export function formatOrderCurrency(amount: number, currency = '$'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasFraction = Math.abs(safe - Math.round(safe)) > 0.001;
  return `${currency}${safe.toLocaleString(undefined, {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function computeOrderTotalNumeric(
  items: StoreOrderItem[],
  formattedTotal?: string
): number {
  let sum = 0;
  let anyPriced = false;
  for (const it of items) {
    const qty = Math.max(1, Math.floor(Number(it.qty) || 1));
    const lineNum = parseOrderNumericValue(it.lineTotalFormatted);
    if (lineNum !== null) {
      sum += lineNum;
      anyPriced = true;
      continue;
    }
    const unitNum = parseOrderNumericValue(it.price);
    if (unitNum !== null) {
      sum += unitNum * qty;
      anyPriced = true;
    }
  }
  if (anyPriced) return sum;
  return parseOrderNumericValue(formattedTotal) ?? 0;
}

function buildCatalogImageLookup(spec: any): {
  byId: Map<string, string>;
  byTitle: Map<string, string>;
} {
  const byId = new Map<string, string>();
  const byTitle = new Map<string, string>();
  if (!spec || typeof spec !== 'object') return { byId, byTitle };

  const feat = spec.featuredShowcase;
  if (feat && typeof feat === 'object' && feat.imageUrl) {
    byId.set('__featured_showcase__', String(feat.imageUrl));
    if (feat.title) byTitle.set(String(feat.title).trim().toLowerCase(), String(feat.imageUrl));
  }

  const sections = Array.isArray(spec.sections) ? spec.sections : [];
  for (const sec of sections) {
    const items = Array.isArray(sec?.items) ? sec.items : [];
    for (const it of items) {
      if (!it?.imageUrl) continue;
      if (it.id) byId.set(String(it.id), String(it.imageUrl));
      if (it.title) byTitle.set(String(it.title).trim().toLowerCase(), String(it.imageUrl));
    }
  }
  return { byId, byTitle };
}

export function normalizeOrderRecord(
  raw: any,
  spec?: any,
  fallbackCurrency = '$'
): StoreOrderRecord {
  const { byId, byTitle } = buildCatalogImageLookup(spec);
  const rawItems = Array.isArray(raw?.items) ? raw.items : [];

  const items: StoreOrderItem[] = rawItems.map((it: any) => {
    const id = String(it?.id || '');
    const title = String(it?.title || 'Item').slice(0, 140);
    const resolvedImg =
      (typeof it?.imageUrl === 'string' && it.imageUrl.trim()) ||
      byId.get(id) ||
      byTitle.get(title.trim().toLowerCase()) ||
      '';
    const qty = Math.max(1, Math.min(999, Math.floor(Number(it?.qty) || 1)));
    return {
      id,
      title,
      subtitle: typeof it?.subtitle === 'string' ? it.subtitle : '',
      description: typeof it?.description === 'string' ? it.description : '',
      price: typeof it?.price === 'string' ? it.price : '',
      imageUrl: resolvedImg || undefined,
      qty,
      lineTotalFormatted:
        typeof it?.lineTotalFormatted === 'string' ? it.lineTotalFormatted : undefined,
    };
  });

  const currency = String(raw?.currency || spec?.currency || fallbackCurrency || '$').slice(0, 8);
  const computedTotal =
    typeof raw?.totalNumeric === 'number' && Number.isFinite(raw.totalNumeric)
      ? raw.totalNumeric
      : computeOrderTotalNumeric(items, raw?.formattedTotal);

  const formattedTotal =
    typeof raw?.formattedTotal === 'string' && raw.formattedTotal.trim()
      ? raw.formattedTotal.trim()
      : formatOrderCurrency(computedTotal, currency);

  const itemCount =
    typeof raw?.itemCount === 'number' && Number.isFinite(raw.itemCount) && raw.itemCount > 0
      ? raw.itemCount
      : items.reduce((acc, it) => acc + it.qty, 0);

  return {
    orderId: String(raw?.orderId || `ORD-${Date.now().toString(36).toUpperCase()}`),
    createdAt: String(raw?.createdAt || new Date().toISOString()),
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : undefined,
    status: normalizeOrderStatus(raw?.status),
    customerName: String(raw?.customerName || 'Walk-in Customer'),
    customerPhone: String(raw?.customerPhone || ''),
    customerEmail: raw?.customerEmail ? String(raw.customerEmail) : null,
    fulfillmentType: raw?.fulfillmentType === 'pickup' ? 'pickup' : 'delivery',
    deliveryAddress: raw?.deliveryAddress ? String(raw.deliveryAddress) : null,
    notes: raw?.notes ? String(raw.notes) : null,
    currency,
    formattedTotal,
    totalNumeric: computedTotal,
    itemCount,
    items,
    source: raw?.source === 'manual' ? 'manual' : 'storefront',
  };
}

export function normalizeStoreOrders(
  rawOrders: unknown,
  spec?: any,
  fallbackCurrency = '$'
): StoreOrderRecord[] {
  if (!Array.isArray(rawOrders)) return [];
  return rawOrders.map((o) => normalizeOrderRecord(o, spec, fallbackCurrency));
}
