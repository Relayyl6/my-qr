'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  ClipboardList,
  Plus,
  Minus,
  Trash2,
  Pencil,
  Search,
  MessageCircle,
  Mail,
  MapPin,
  Store,
  Copy,
  RefreshCw,
  Loader2,
  Package,
  AlertCircle,
  XCircle,
} from 'lucide-react';
import { getOptimizedStorageUrl } from '@/lib/media';
import {
  ORDER_STATUS_META,
  computeOrderTotalNumeric,
  formatOrderCurrency,
  parseOrderNumericValue,
  type OrderStatus,
  type StoreOrderItem,
  type StoreOrderRecord,
} from '@/lib/catalog/orders';
import { sanitizeWhatsappDigits } from './CartWishlistDrawer';
import { CatalogOrdersSkeleton } from '@/components/WorkspaceSkeletons';

export interface CatalogPickerItem {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  price?: string;
  imageUrl?: string;
}

interface CatalogOrdersModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemId: string;
  slug: string;
  businessTitle: string;
  currency: string;
  isDark: boolean;
  surfaceBg: string;
  surfaceBorder: string;
  pageText: string;
  accentColor: string;
  orders: StoreOrderRecord[];
  onOrdersChange: (nextOrders: StoreOrderRecord[]) => void;
  catalogItems: CatalogPickerItem[];
  initialOrderRef?: string | null;
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function CatalogOrdersModal({
  isOpen,
  onClose,
  itemId,
  slug,
  businessTitle,
  currency,
  isDark,
  surfaceBg,
  surfaceBorder,
  pageText,
  accentColor,
  orders,
  onOrdersChange,
  catalogItems,
  initialOrderRef,
}: CatalogOrdersModalProps) {
  const [mounted, setMounted] = useState(false);
  const [rendered, setRendered] = useState(false);
  const [entered, setEntered] = useState(false);

  const [viewMode, setViewMode] = useState<'list' | 'detail' | 'create'>('list');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(initialOrderRef || null);
  const [isEditingOrder, setIsEditingOrder] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [loadingOrders, setLoadingOrders] = useState(false);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  // Shared draft form for creating or editing an order
  const [draftCustomerName, setDraftCustomerName] = useState('');
  const [draftCustomerPhone, setDraftCustomerPhone] = useState('');
  const [draftCustomerEmail, setDraftCustomerEmail] = useState('');
  const [draftFulfillment, setDraftFulfillment] = useState<'delivery' | 'pickup'>('delivery');
  const [draftAddress, setDraftAddress] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftStatus, setDraftStatus] = useState<OrderStatus>('pending');
  const [draftItems, setDraftItems] = useState<StoreOrderItem[]>([]);
  const [customItemTitle, setCustomItemTitle] = useState('');
  const [customItemPrice, setCustomItemPrice] = useState('');
  const [savingForm, setSavingForm] = useState(false);

  const onCloseRef = useRef(onClose);
  const prevOpenRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = isOpen;

    if (isOpen) {
      if (!wasOpen) {
        setErrorMsg(null);
        setConfirmDeleteId(null);
        setIsEditingOrder(false);
        if (initialOrderRef) {
          setSelectedOrderId(initialOrderRef);
          setViewMode('detail');
        } else {
          setSelectedOrderId(null);
          setViewMode('list');
        }
      }
      setRendered(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setEntered(true));
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    } else {
      setEntered(false);
      const timer = setTimeout(() => setRendered(false), 260);
      return () => clearTimeout(timer);
    }
  }, [isOpen, initialOrderRef]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  const selectedOrder = useMemo(() => {
    if (!selectedOrderId) return null;
    const norm = selectedOrderId.trim().toLowerCase();
    return orders.find((o) => o.orderId.toLowerCase() === norm) || null;
  }, [orders, selectedOrderId]);

  const summary = useMemo(() => {
    let totalSold = 0;
    let completedRevenue = 0;
    let pending = 0;
    let confirmed = 0;
    let completed = 0;
    let cancelled = 0;

    for (const o of orders) {
      if (o.status === 'cancelled') {
        cancelled += 1;
        continue;
      }
      const amt = o.totalNumeric || 0;
      totalSold += amt;
      if (o.status === 'completed') {
        completed += 1;
        completedRevenue += amt;
      } else if (o.status === 'confirmed') {
        confirmed += 1;
      } else {
        pending += 1;
      }
    }

    return {
      totalCount: orders.length,
      totalSold,
      completedRevenue,
      pending,
      confirmed,
      completed,
      cancelled,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      const inOrder =
        o.orderId.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        (o.customerEmail || '').toLowerCase().includes(q) ||
        o.items.some((it) => it.title.toLowerCase().includes(q));
      return inOrder;
    });
  }, [orders, searchQuery, statusFilter]);

  const refreshFromServer = async () => {
    setLoadingOrders(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/menu/${itemId}/orders`, { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not refresh orders');
      if (Array.isArray(json.orders)) onOrdersChange(json.orders);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not refresh orders.');
    } finally {
      setLoadingOrders(false);
    }
  };

  const handleUpdateStatus = async (orderId: string, nextStatus: OrderStatus) => {
    setMutatingId(orderId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/menu/${itemId}/orders`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status: nextStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Failed to update status');
      if (Array.isArray(json.orders)) onOrdersChange(json.orders);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update order status.');
    } finally {
      setMutatingId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setMutatingId(orderId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/menu/${itemId}/orders?orderId=${encodeURIComponent(orderId)}`, {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Failed to delete order');
      if (Array.isArray(json.orders)) onOrdersChange(json.orders);
      setConfirmDeleteId(null);
      if (selectedOrderId && selectedOrderId.toLowerCase() === orderId.toLowerCase()) {
        setSelectedOrderId(null);
        setViewMode('list');
        setIsEditingOrder(false);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not delete order.');
    } finally {
      setMutatingId(null);
    }
  };

  const openOrderDetail = (order: StoreOrderRecord) => {
    setSelectedOrderId(order.orderId);
    setViewMode('detail');
    setIsEditingOrder(false);
    setConfirmDeleteId(null);
    setErrorMsg(null);
    if (typeof window !== 'undefined' && slug) {
      window.history.replaceState(null, '', `/m/${slug}/${encodeURIComponent(order.orderId)}`);
    }
  };

  const goBackToList = () => {
    setViewMode('list');
    setSelectedOrderId(null);
    setIsEditingOrder(false);
    setConfirmDeleteId(null);
    setErrorMsg(null);
    if (typeof window !== 'undefined' && slug) {
      window.history.replaceState(null, '', `/m/${slug}`);
    }
  };

  const startCreateOrder = () => {
    setDraftCustomerName('');
    setDraftCustomerPhone('');
    setDraftCustomerEmail('');
    setDraftFulfillment('delivery');
    setDraftAddress('');
    setDraftNotes('');
    setDraftStatus('pending');
    setDraftItems([]);
    setCustomItemTitle('');
    setCustomItemPrice('');
    setErrorMsg(null);
    setViewMode('create');
  };

  const startEditSelectedOrder = (order: StoreOrderRecord) => {
    setDraftCustomerName(order.customerName);
    setDraftCustomerPhone(order.customerPhone);
    setDraftCustomerEmail(order.customerEmail || '');
    setDraftFulfillment(order.fulfillmentType);
    setDraftAddress(order.deliveryAddress || '');
    setDraftNotes(order.notes || '');
    setDraftStatus(order.status);
    setDraftItems(order.items.map((it) => ({ ...it })));
    setCustomItemTitle('');
    setCustomItemPrice('');
    setErrorMsg(null);
    setIsEditingOrder(true);
  };

  const handleAddPickerItemToDraft = (pick: CatalogPickerItem) => {
    setDraftItems((prev) => {
      const existingIdx = prev.findIndex((p) => p.id === pick.id && p.title === pick.title);
      const unitNum = parseOrderNumericValue(pick.price);
      if (existingIdx >= 0) {
        const next = [...prev];
        const nextQty = next[existingIdx].qty + 1;
        next[existingIdx] = {
          ...next[existingIdx],
          qty: nextQty,
          lineTotalFormatted:
            unitNum !== null
              ? formatOrderCurrency(unitNum * nextQty, currency)
              : next[existingIdx].price || 'Quote',
        };
        return next;
      }
      return [
        ...prev,
        {
          id: pick.id,
          title: pick.title,
          subtitle: pick.subtitle || '',
          description: pick.description || '',
          price: pick.price || '',
          imageUrl: pick.imageUrl || '',
          qty: 1,
          lineTotalFormatted:
            unitNum !== null ? formatOrderCurrency(unitNum, currency) : pick.price || 'Quote',
        },
      ];
    });
  };

  const handleAddCustomItemToDraft = () => {
    const title = customItemTitle.trim();
    if (!title) return;
    const price = customItemPrice.trim();
    const unitNum = parseOrderNumericValue(price);
    setDraftItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        title,
        subtitle: '',
        description: '',
        price,
        qty: 1,
        lineTotalFormatted: unitNum !== null ? formatOrderCurrency(unitNum, currency) : price || 'Quote',
      },
    ]);
    setCustomItemTitle('');
    setCustomItemPrice('');
  };

  const handleDraftItemQty = (idx: number, delta: number) => {
    setDraftItems((prev) => {
      const next = [...prev];
      const nextQty = next[idx].qty + delta;
      if (nextQty <= 0) {
        return next.filter((_, i) => i !== idx);
      }
      const unitNum = parseOrderNumericValue(next[idx].price);
      next[idx] = {
        ...next[idx],
        qty: nextQty,
        lineTotalFormatted:
          unitNum !== null
            ? formatOrderCurrency(unitNum * nextQty, currency)
            : next[idx].price || 'Quote',
      };
      return next;
    });
  };

  const draftTotalNumeric = useMemo(
    () => computeOrderTotalNumeric(draftItems),
    [draftItems]
  );

  const handleSaveCreateOrEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftCustomerName.trim()) {
      setErrorMsg('Customer name is required.');
      return;
    }
    if (draftItems.length === 0) {
      setErrorMsg('Add at least one item to the order.');
      return;
    }

    setSavingForm(true);
    setErrorMsg(null);
    const formattedTotal = formatOrderCurrency(draftTotalNumeric, currency);

    try {
      const isCreate = viewMode === 'create';
      const res = await fetch(`/api/menu/${itemId}/orders`, {
        method: isCreate ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isCreate ? {} : { orderId: selectedOrder?.orderId }),
          customerName: draftCustomerName.trim(),
          customerPhone: draftCustomerPhone.trim(),
          customerEmail: draftCustomerEmail.trim(),
          fulfillmentType: draftFulfillment,
          deliveryAddress: draftFulfillment === 'delivery' ? draftAddress.trim() : '',
          notes: draftNotes.trim(),
          status: draftStatus,
          currency,
          formattedTotal,
          items: draftItems,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not save order');

      if (Array.isArray(json.orders)) onOrdersChange(json.orders);
      if (json.order) {
        openOrderDetail(json.order);
      } else {
        setIsEditingOrder(false);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save order.');
    } finally {
      setSavingForm(false);
    }
  };

  const copyOrderDirectUrl = (orderId: string) => {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/m/${slug}/${orderId}`
        : `/m/${slug}/${orderId}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedLinkId(orderId);
    setTimeout(() => setCopiedLinkId(null), 2000);
  };

  if (!mounted || !rendered) return null;

  const inputCls = `w-full px-3 py-2 rounded-xl border text-xs outline-none transition-colors ${
    isDark
      ? 'bg-white/[0.04] border-white/15 text-white placeholder:text-white/35 focus:border-white/35'
      : 'bg-black/[0.03] border-black/15 text-[#11140F] placeholder:text-black/40 focus:border-black/35'
  }`;

  return createPortal(
    <div
      onClick={() => onCloseRef.current()}
      role="dialog"
      aria-modal="true"
      aria-label="Storefront Orders Manager"
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        transition: 'background-color 240ms ease, opacity 240ms ease',
      }}
      className={`z-[9999] flex items-center justify-center p-2.5 sm:p-5 backdrop-blur-sm ${
        entered ? 'bg-black/70 opacity-100' : 'bg-black/0 opacity-0 pointer-events-none'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: surfaceBg,
          color: pageText,
          borderColor: surfaceBorder,
          transform: entered ? 'translate3d(0,0,0) scale(1)' : 'translate3d(0,12px,0) scale(0.98)',
          transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
        }}
        className="w-full max-w-4xl max-h-[90vh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden will-change-transform"
      >
        {/* Top Modal Header */}
        <div
          className="px-4 sm:px-6 py-4 border-b flex flex-wrap items-center justify-between gap-2.5 shrink-0"
          style={{ borderColor: surfaceBorder }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {viewMode !== 'list' ? (
              <button
                type="button"
                onClick={goBackToList}
                className={`px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'
                }`}
                style={{ borderColor: surfaceBorder }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Orders</span>
              </button>
            ) : (
              <div
                className="w-9 h-9 rounded-2xl flex items-center justify-center text-white shrink-0"
                style={{ backgroundColor: accentColor }}
              >
                <ClipboardList className="w-4 h-4" />
              </div>
            )}

            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                {viewMode === 'create'
                  ? 'Create Manual Order'
                  : viewMode === 'detail'
                  ? selectedOrder
                    ? `Order ${selectedOrder.orderId}`
                    : `Order ${selectedOrderId || ''}`
                  : `${businessTitle} — Orders & Sales`}
              </h2>
              <p className="text-[11px] opacity-60 truncate">
                {viewMode === 'create'
                  ? 'Log a walk-in or direct social DM order'
                  : viewMode === 'detail' && selectedOrder
                  ? `Placed ${formatDateTime(selectedOrder.createdAt)} · ${selectedOrder.customerName}`
                  : `Owner-only storefront order ledger · ${summary.totalCount} total`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {viewMode === 'list' && (
              <>
                <button
                  type="button"
                  onClick={refreshFromServer}
                  disabled={loadingOrders}
                  className={`p-2 rounded-full border text-xs cursor-pointer transition-colors disabled:opacity-50 ${
                    isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'
                  }`}
                  style={{ borderColor: surfaceBorder }}
                  title="Refresh orders"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={startCreateOrder}
                  className="px-3.5 py-1.5 rounded-full text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer hover:opacity-95"
                  style={{ backgroundColor: accentColor }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Order</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onCloseRef.current()}
              className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                isDark ? 'bg-white/10 hover:bg-white/20' : 'bg-black/5 hover:bg-black/10'
              }`}
              aria-label="Close orders modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* ==================== GENERAL ORDER LIST ==================== */}
          {viewMode === 'list' && loadingOrders && orders.length === 0 && (
            <CatalogOrdersSkeleton />
          )}

          {viewMode === 'list' && (!loadingOrders || orders.length > 0) && (
            <div className="space-y-4">
              {/* Summary KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div
                  className="p-3.5 rounded-2xl border space-y-1"
                  style={{ borderColor: surfaceBorder }}
                >
                  <span className="text-[10px] font-mono uppercase tracking-wider opacity-55">
                    Total Sold
                  </span>
                  <div className="text-lg font-extrabold font-mono tracking-tight">
                    {formatOrderCurrency(summary.totalSold, currency)}
                  </div>
                  <div className="text-[10.5px] opacity-60">
                    {formatOrderCurrency(summary.completedRevenue, currency)} completed
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`p-3.5 rounded-2xl border text-left space-y-1 cursor-pointer transition-all ${
                    statusFilter === 'all' ? 'ring-2' : 'opacity-85 hover:opacity-100'
                  }`}
                  style={{
                    borderColor: surfaceBorder,
                    ...(statusFilter === 'all' ? { borderColor: accentColor } : {}),
                  }}
                >
                  <span className="text-[10px] font-mono uppercase tracking-wider opacity-55">
                    All Orders
                  </span>
                  <div className="text-lg font-extrabold font-mono">{summary.totalCount}</div>
                  <div className="text-[10.5px] opacity-60">{summary.confirmed} confirmed</div>
                </button>

                <button
                  type="button"
                  onClick={() => setStatusFilter('pending')}
                  className={`p-3.5 rounded-2xl border text-left space-y-1 cursor-pointer transition-all ${
                    statusFilter === 'pending' ? 'ring-2' : 'opacity-85 hover:opacity-100'
                  }`}
                  style={{
                    borderColor: statusFilter === 'pending' ? '#F59E0B' : surfaceBorder,
                  }}
                >
                  <span className="text-[10px] font-mono uppercase tracking-wider text-amber-500">
                    Pending
                  </span>
                  <div className="text-lg font-extrabold font-mono">{summary.pending}</div>
                  <div className="text-[10.5px] opacity-60">Awaiting fulfillment</div>
                </button>

                <button
                  type="button"
                  onClick={() => setStatusFilter('completed')}
                  className={`p-3.5 rounded-2xl border text-left space-y-1 cursor-pointer transition-all ${
                    statusFilter === 'completed' ? 'ring-2' : 'opacity-85 hover:opacity-100'
                  }`}
                  style={{
                    borderColor: statusFilter === 'completed' ? '#10B981' : surfaceBorder,
                  }}
                >
                  <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-500">
                    Completed
                  </span>
                  <div className="text-lg font-extrabold font-mono">{summary.completed}</div>
                  <div className="text-[10.5px] opacity-60">Fulfilled orders</div>
                </button>
              </div>

              {/* Search & Status Filter Pills */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 justify-between">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 opacity-45 absolute left-3.5 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search ORD ref, customer name, phone, or item..."
                    className={`${inputCls} pl-9`}
                  />
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(['all', 'pending', 'confirmed', 'completed', 'cancelled'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className="px-3 py-1.5 rounded-full text-[11px] font-semibold capitalize border cursor-pointer transition-all"
                      style={
                        statusFilter === st
                          ? { backgroundColor: accentColor, color: '#FFFFFF', borderColor: accentColor }
                          : { borderColor: surfaceBorder, opacity: 0.72 }
                      }
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Order Cards */}
              {filteredOrders.length === 0 ? (
                <div
                  className="py-12 px-6 rounded-3xl border text-center space-y-2.5"
                  style={{ borderColor: surfaceBorder }}
                >
                  <Package className="w-8 h-8 mx-auto opacity-35" />
                  <p className="text-sm font-bold">
                    {orders.length === 0 ? 'No orders logged yet' : 'No matching orders found'}
                  </p>
                  <p className="text-xs opacity-60 max-w-sm mx-auto">
                    {orders.length === 0
                      ? 'Customer checkouts from your storefront automatically appear here, or you can create a manual order.'
                      : 'Try clearing your search or selecting another status filter.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredOrders.map((order) => {
                    const meta = ORDER_STATUS_META[order.status];
                    const isCompleted = order.status === 'completed';
                    const isBusy = mutatingId === order.orderId;
                    return (
                      <div
                        key={order.orderId}
                        className={`p-3.5 sm:p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center gap-3 justify-between ${
                          isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-black/[0.02]'
                        }`}
                        style={{ borderColor: surfaceBorder }}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          {/* Quick Check-off Button */}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleUpdateStatus(
                                order.orderId,
                                isCompleted ? 'pending' : 'completed'
                              )
                            }
                            title={
                              isCompleted ? 'Mark as Pending' : 'Check off as Completed'
                            }
                            className={`mt-0.5 w-6 h-6 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-all disabled:opacity-50 ${
                              isCompleted
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : isDark
                                ? 'border-white/25 hover:border-emerald-400'
                                : 'border-black/25 hover:border-emerald-600'
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : isCompleted ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : null}
                          </button>

                          {/* Clickable Summary */}
                          <button
                            type="button"
                            onClick={() => openOrderDetail(order)}
                            className="text-left min-w-0 flex-1 space-y-1.5 cursor-pointer"
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-extrabold text-xs px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10">
                                {order.orderId}
                              </span>
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${meta.badgeClass}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                                {meta.label}
                              </span>
                              <span className="text-[11px] opacity-55">
                                {formatDateTime(order.createdAt)}
                              </span>
                              {order.source === 'manual' && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-500 font-semibold">
                                  Manual
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 flex-wrap text-xs">
                              <span className="font-bold">{order.customerName}</span>
                              {order.customerPhone && (
                                <span className="opacity-65 font-mono">{order.customerPhone}</span>
                              )}
                              <span className="opacity-55">
                                · {order.fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery'}
                              </span>
                            </div>

                            {/* Product Thumbnails + Names */}
                            <div className="flex items-center gap-2 pt-0.5">
                              {order.items.some((it) => it.imageUrl) && (
                                <div className="flex -space-x-2 shrink-0">
                                  {order.items
                                    .filter((it) => it.imageUrl)
                                    .slice(0, 3)
                                    .map((it, i) => (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img
                                        key={`${it.id}-${i}`}
                                        src={getOptimizedStorageUrl(it.imageUrl!)}
                                        alt={it.title}
                                        className="w-7 h-7 rounded-lg object-cover border"
                                        style={{ borderColor: surfaceBorder }}
                                      />
                                    ))}
                                </div>
                              )}
                              <p className="text-[11.5px] opacity-70 truncate">
                                {order.items.map((it) => `${it.title} ×${it.qty}`).join(', ')}
                              </p>
                            </div>
                          </button>
                        </div>

                        {/* Right Price + Quick Actions */}
                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 pl-9 sm:pl-0">
                          <button
                            type="button"
                            onClick={() => openOrderDetail(order)}
                            className="font-mono font-extrabold text-sm cursor-pointer hover:underline"
                            style={{ color: accentColor }}
                          >
                            {order.formattedTotal}
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openOrderDetail(order)}
                              className="px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer"
                              style={{ borderColor: surfaceBorder }}
                            >
                              View
                            </button>
                            {confirmDeleteId === order.orderId ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteOrder(order.orderId)}
                                className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(order.orderId)}
                                className="p-1.5 rounded-full opacity-55 hover:opacity-100 hover:text-rose-500 cursor-pointer"
                                title="Delete order"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ==================== SPECIFIC ORDER DETAIL VIEW ==================== */}
          {viewMode === 'detail' && !isEditingOrder && (
            <>
              {!selectedOrder ? (
                <div
                  className="py-12 px-6 rounded-3xl border text-center space-y-3"
                  style={{ borderColor: surfaceBorder }}
                >
                  <AlertCircle className="w-8 h-8 mx-auto opacity-45" />
                  <h3 className="text-sm font-bold">Order {selectedOrderId} Not Found</h3>
                  <p className="text-xs opacity-60 max-w-sm mx-auto">
                    This order reference does not exist in this store&apos;s log or may have been deleted.
                  </p>
                  <button
                    type="button"
                    onClick={goBackToList}
                    className="px-4 py-2 rounded-full text-white text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: accentColor }}
                  >
                    View All Orders
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Top Bar: Direct Link + Actions + Status Controls */}
                  <div
                    className="p-4 rounded-2xl border space-y-3"
                    style={{ borderColor: surfaceBorder }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-extrabold text-sm px-2.5 py-1 rounded-lg bg-black/5 dark:bg-white/10">
                          {selectedOrder.orderId}
                        </span>
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 ${
                            ORDER_STATUS_META[selectedOrder.status].badgeClass
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              ORDER_STATUS_META[selectedOrder.status].dotClass
                            }`}
                          />
                          {ORDER_STATUS_META[selectedOrder.status].label}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => copyOrderDirectUrl(selectedOrder.orderId)}
                          className="px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          style={{ borderColor: surfaceBorder }}
                        >
                          {copiedLinkId === selectedOrder.orderId ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {copiedLinkId === selectedOrder.orderId ? 'Link Copied' : 'Copy Order Link'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditSelectedOrder(selectedOrder)}
                          className="px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          style={{ borderColor: surfaceBorder }}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        {confirmDeleteId === selectedOrder.orderId ? (
                          <button
                            type="button"
                            disabled={mutatingId === selectedOrder.orderId}
                            onClick={() => handleDeleteOrder(selectedOrder.orderId)}
                            className="px-3 py-1.5 rounded-full bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(selectedOrder.orderId)}
                            className="px-3 py-1.5 rounded-full border border-rose-500/30 text-rose-500 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 1-Tap Status Check-Off Selector */}
                    <div className="pt-2 border-t flex flex-wrap items-center gap-1.5" style={{ borderColor: surfaceBorder }}>
                      <span className="text-[11px] font-semibold opacity-60 mr-1">Mark Status:</span>
                      {(
                        [
                          { id: 'pending', label: 'Pending', icon: Clock },
                          { id: 'confirmed', label: 'Confirmed', icon: Check },
                          { id: 'completed', label: 'Completed', icon: CheckCircle2 },
                          { id: 'cancelled', label: 'Cancelled', icon: XCircle },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = selectedOrder.status === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={mutatingId === selectedOrder.orderId}
                            onClick={() => handleUpdateStatus(selectedOrder.orderId, opt.id)}
                            className={`px-3 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50 ${
                              active ? ORDER_STATUS_META[opt.id].badgeClass : 'opacity-65 hover:opacity-100'
                            }`}
                            style={active ? undefined : { borderColor: surfaceBorder }}
                          >
                            <Icon className="w-3 h-3" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Customer & Fulfillment Info */}
                  <div
                    className="p-4 rounded-2xl border grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
                    style={{ borderColor: surfaceBorder }}
                  >
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider opacity-50">
                        Customer Details
                      </span>
                      <div className="font-bold text-sm">{selectedOrder.customerName}</div>
                      {selectedOrder.customerPhone && (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono opacity-80">{selectedOrder.customerPhone}</span>
                          {sanitizeWhatsappDigits(selectedOrder.customerPhone) && (
                            <a
                              href={`https://wa.me/${sanitizeWhatsappDigits(
                                selectedOrder.customerPhone
                              )}?text=${encodeURIComponent(
                                `Hi ${selectedOrder.customerName}, update on your ${businessTitle} order (${selectedOrder.orderId}): status is now *${ORDER_STATUS_META[selectedOrder.status].label}*.`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#25D366]/15 text-[#25D366] font-bold text-[10.5px]"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>WhatsApp Customer</span>
                            </a>
                          )}
                        </div>
                      )}
                      {selectedOrder.customerEmail && (
                        <div className="flex items-center gap-1.5 opacity-75">
                          <Mail className="w-3 h-3" />
                          <span>{selectedOrder.customerEmail}</span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider opacity-50">
                        Fulfillment &amp; Notes
                      </span>
                      <div className="flex items-center gap-1.5 font-semibold">
                        {selectedOrder.fulfillmentType === 'pickup' ? (
                          <>
                            <Store className="w-3.5 h-3.5" style={{ color: accentColor }} />
                            <span>Store Pickup</span>
                          </>
                        ) : (
                          <>
                            <MapPin className="w-3.5 h-3.5" style={{ color: accentColor }} />
                            <span>Delivery</span>
                          </>
                        )}
                      </div>
                      {selectedOrder.fulfillmentType === 'delivery' && selectedOrder.deliveryAddress && (
                        <p className="opacity-80 leading-relaxed">{selectedOrder.deliveryAddress}</p>
                      )}
                      {selectedOrder.notes && (
                        <p className="opacity-75 italic">Notes: {selectedOrder.notes}</p>
                      )}
                    </div>
                  </div>

                  {/* Full Itemized Order Products (with Images & Descriptions) */}
                  <div
                    className="rounded-2xl border overflow-hidden"
                    style={{ borderColor: surfaceBorder }}
                  >
                    <div
                      className="px-4 py-3 border-b flex items-center justify-between text-xs font-bold"
                      style={{ borderColor: surfaceBorder }}
                    >
                      <span>Items Ordered ({selectedOrder.itemCount})</span>
                      <span className="font-mono" style={{ color: accentColor }}>
                        {selectedOrder.formattedTotal}
                      </span>
                    </div>

                    <div className="divide-y" style={{ borderColor: surfaceBorder }}>
                      {selectedOrder.items.map((it, idx) => (
                        <div
                          key={`${it.id}-${idx}`}
                          className="p-4 flex items-start gap-3.5"
                          style={{ borderColor: surfaceBorder }}
                        >
                          {it.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={getOptimizedStorageUrl(it.imageUrl)}
                              alt={it.title}
                              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border shrink-0 bg-black/5"
                              style={{ borderColor: surfaceBorder }}
                            />
                          ) : (
                            <div
                              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border flex items-center justify-center opacity-40 shrink-0"
                              style={{ borderColor: surfaceBorder }}
                            >
                              <Package className="w-5 h-5" />
                            </div>
                          )}

                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-bold text-xs sm:text-sm leading-snug">{it.title}</h4>
                              <span className="font-mono font-bold text-xs sm:text-sm shrink-0">
                                {it.lineTotalFormatted || it.price || '—'}
                              </span>
                            </div>
                            {it.subtitle && (
                              <p className="text-[11px] font-semibold" style={{ color: accentColor }}>
                                {it.subtitle}
                              </p>
                            )}
                            {it.description && it.description !== it.subtitle && (
                              <p className="text-xs opacity-70 leading-relaxed">{it.description}</p>
                            )}
                            <div className="text-[11px] font-mono opacity-60 pt-0.5">
                              Qty: ×{it.qty}
                              {it.price ? ` · Unit: ${it.price}` : ''}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div
                      className="px-4 py-3.5 border-t flex items-center justify-between text-sm font-extrabold"
                      style={{ borderColor: surfaceBorder }}
                    >
                      <span>Order Total</span>
                      <span className="font-mono text-base" style={{ color: accentColor }}>
                        {selectedOrder.formattedTotal}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ==================== CREATE OR EDIT ORDER FORM ==================== */}
          {(viewMode === 'create' || (viewMode === 'detail' && isEditingOrder)) && (
            <form onSubmit={handleSaveCreateOrEdit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold opacity-75 block">Customer Name *</label>
                  <input
                    type="text"
                    required
                    value={draftCustomerName}
                    onChange={(e) => setDraftCustomerName(e.target.value)}
                    placeholder="e.g. Tunde Bakare"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold opacity-75 block">Phone / WhatsApp</label>
                  <input
                    type="tel"
                    value={draftCustomerPhone}
                    onChange={(e) => setDraftCustomerPhone(e.target.value)}
                    placeholder="+234 800 000 0000"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold opacity-75 block">Email (Optional)</label>
                  <input
                    type="email"
                    value={draftCustomerEmail}
                    onChange={(e) => setDraftCustomerEmail(e.target.value)}
                    placeholder="customer@email.com"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold opacity-75 block">Order Status</label>
                  <select
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value as OrderStatus)}
                    className={inputCls}
                  >
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold opacity-75 block">Fulfillment</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['delivery', 'pickup'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setDraftFulfillment(type)}
                        className="py-2 px-3 rounded-xl border text-xs font-bold capitalize cursor-pointer"
                        style={
                          draftFulfillment === type
                            ? { backgroundColor: accentColor, color: '#FFFFFF', borderColor: accentColor }
                            : { borderColor: surfaceBorder }
                        }
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>
                {draftFulfillment === 'delivery' && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold opacity-75 block">Delivery Address</label>
                    <input
                      type="text"
                      value={draftAddress}
                      onChange={(e) => setDraftAddress(e.target.value)}
                      placeholder="Street, area, landmarks..."
                      className={inputCls}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold opacity-75 block">Order Notes</label>
                <input
                  type="text"
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Engraving, sizing, special requests..."
                  className={inputCls}
                />
              </div>

              {/* Quick Catalog Picker */}
              {catalogItems.length > 0 && (
                <div
                  className="p-3.5 rounded-2xl border space-y-2"
                  style={{ borderColor: surfaceBorder }}
                >
                  <span className="text-[11px] font-bold opacity-75 block">
                    Quick-Add Catalog Items
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                    {catalogItems.map((pick) => (
                      <button
                        key={`${pick.id}-${pick.title}`}
                        type="button"
                        onClick={() => handleAddPickerItemToDraft(pick)}
                        className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                          isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'
                        }`}
                        style={{ borderColor: surfaceBorder }}
                      >
                        <Plus className="w-3 h-3" />
                        <span>{pick.title}</span>
                        {pick.price && (
                          <span className="font-mono opacity-60">
                            ({/^[₦$€£¥]/.test(pick.price.trim()) ? pick.price : `${currency}${pick.price}`})
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Add Custom Line Item */}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={customItemTitle}
                  onChange={(e) => setCustomItemTitle(e.target.value)}
                  placeholder="Or enter custom item name..."
                  className={`${inputCls} flex-1`}
                />
                <input
                  type="text"
                  value={customItemPrice}
                  onChange={(e) => setCustomItemPrice(e.target.value)}
                  placeholder={`Unit price (e.g. ${currency}50)`}
                  className={`${inputCls} sm:w-36`}
                />
                <button
                  type="button"
                  onClick={handleAddCustomItemToDraft}
                  className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer shrink-0"
                  style={{ borderColor: surfaceBorder }}
                >
                  + Add Row
                </button>
              </div>

              {/* Draft Items List */}
              <div
                className="rounded-2xl border divide-y"
                style={{ borderColor: surfaceBorder }}
              >
                {draftItems.length === 0 ? (
                  <p className="p-4 text-xs opacity-55 text-center">
                    No items added yet. Tap catalog pills above or add a custom item row.
                  </p>
                ) : (
                  draftItems.map((it, idx) => (
                    <div
                      key={`${it.id}-${idx}`}
                      className="p-3 flex items-center justify-between gap-2 text-xs"
                      style={{ borderColor: surfaceBorder }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold truncate">{it.title}</div>
                        <div className="text-[11px] opacity-60 font-mono">
                          {it.price || 'Quote'} · Line: {it.lineTotalFormatted || it.price || 'Quote'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDraftItemQty(idx, -1)}
                          className="w-6 h-6 rounded-full border flex items-center justify-center cursor-pointer"
                          style={{ borderColor: surfaceBorder }}
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center font-mono font-bold">{it.qty}</span>
                        <button
                          type="button"
                          onClick={() => handleDraftItemQty(idx, 1)}
                          className="w-6 h-6 rounded-full border flex items-center justify-center cursor-pointer"
                          style={{ borderColor: surfaceBorder }}
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <div className="text-xs font-bold">
                  Total:{' '}
                  <span className="font-mono text-sm" style={{ color: accentColor }}>
                    {formatOrderCurrency(draftTotalNumeric, currency)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (viewMode === 'create') goBackToList();
                      else setIsEditingOrder(false);
                    }}
                    className="px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer"
                    style={{ borderColor: surfaceBorder }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingForm}
                    className="px-5 py-2 rounded-full text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: accentColor }}
                  >
                    {savingForm && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{viewMode === 'create' ? 'Create Order' : 'Save Changes'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
