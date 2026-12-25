import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import {
  computeOrderTotalNumeric,
  formatOrderCurrency,
  normalizeOrderRecord,
  normalizeOrderStatus,
  normalizeStoreOrders,
  parseOrderNumericValue,
  type StoreOrderItem,
  type StoreOrderRecord,
} from '@/lib/catalog/orders';

export const dynamic = 'force-dynamic';

async function requireMenuOwner(id: string) {
  const user = await getCurrentUser();
  if (!user) {
    return { error: NextResponse.json({ error: 'Authentication required' }, { status: 401 }) };
  }

  const item = await prisma.microSaasItem.findUnique({
    where: { id },
  });

  if (!item || item.type !== 'menu') {
    return { error: NextResponse.json({ error: 'Storefront not found' }, { status: 404 }) };
  }

  if (item.userId !== user.id) {
    return { error: NextResponse.json({ error: 'Only the store creator can manage orders' }, { status: 403 }) };
  }

  return { user, item };
}

async function persistOrders(itemId: string, slug: string, orders: StoreOrderRecord[], orderRef?: string) {
  await prisma.$executeRaw`
    UPDATE "MicroSaasItem"
    SET "spec" = jsonb_set(COALESCE("spec"::jsonb, '{}'::jsonb), '{orders}', ${JSON.stringify(orders)}::jsonb, true),
        "updatedAt" = NOW()
    WHERE "id" = ${itemId}
  `;
  revalidatePath(`/m/${slug}`);
  if (orderRef) revalidatePath(`/m/${slug}/${orderRef}`);
}

function sanitizeIncomingItems(rawItems: any[], currency: string): StoreOrderItem[] {
  return rawItems.slice(0, 60).map((it: any) => {
    const qty = Math.max(1, Math.min(999, Math.floor(Number(it?.qty) || 1)));
    const price = String(it?.price || '').trim().slice(0, 40);
    const unitNum = parseOrderNumericValue(price);
    const explicitLine = String(it?.lineTotalFormatted || '').trim().slice(0, 64);
    const lineTotalFormatted =
      explicitLine ||
      (unitNum !== null ? formatOrderCurrency(unitNum * qty, currency) : price || 'Quote');

    return {
      id: String(it?.id || `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
      title: String(it?.title || 'Item').trim().slice(0, 140),
      subtitle: String(it?.subtitle || '').trim().slice(0, 180),
      description: String(it?.description || '').trim().slice(0, 400),
      price,
      imageUrl:
        typeof it?.imageUrl === 'string' && it.imageUrl.trim()
          ? it.imageUrl.trim().slice(0, 600)
          : undefined,
      qty,
      lineTotalFormatted,
    };
  });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await requireMenuOwner(id);
    if ('error' in auth) return auth.error;

    const spec = auth.item.spec && typeof auth.item.spec === 'object' ? (auth.item.spec as any) : {};
    const orders = normalizeStoreOrders(spec.orders, spec, spec.currency || '$');
    return NextResponse.json(
      { ok: true, orders },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to load orders' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await requireMenuOwner(id);
    if ('error' in auth) return auth.error;

    const body = await req.json().catch(() => ({}));
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      return NextResponse.json({ error: 'Add at least one item to create an order' }, { status: 400 });
    }

    const spec = auth.item.spec && typeof auth.item.spec === 'object' ? (auth.item.spec as any) : {};
    const currency = String(body.currency || spec.currency || '$').slice(0, 8);
    const items = sanitizeIncomingItems(rawItems, currency);
    const totalNumeric = computeOrderTotalNumeric(items, body.formattedTotal);
    const formattedTotal =
      typeof body.formattedTotal === 'string' && body.formattedTotal.trim()
        ? body.formattedTotal.trim().slice(0, 64)
        : formatOrderCurrency(totalNumeric, currency);

    const orderId = `ORD-${Date.now().toString(36).toUpperCase()}`;
    const createdAt = new Date().toISOString();

    const newOrder = normalizeOrderRecord(
      {
        orderId,
        createdAt,
        updatedAt: createdAt,
        status: normalizeOrderStatus(body.status),
        customerName: String(body.customerName || 'Walk-in Customer').trim().slice(0, 120),
        customerPhone: String(body.customerPhone || '').trim().slice(0, 60),
        customerEmail: String(body.customerEmail || '').trim().slice(0, 160) || null,
        fulfillmentType: body.fulfillmentType === 'pickup' ? 'pickup' : 'delivery',
        deliveryAddress:
          body.fulfillmentType === 'pickup'
            ? null
            : String(body.deliveryAddress || '').trim().slice(0, 300) || null,
        notes: String(body.notes || '').trim().slice(0, 500) || null,
        currency,
        formattedTotal,
        totalNumeric,
        itemCount: items.reduce((acc, it) => acc + it.qty, 0),
        items,
        source: 'manual',
      },
      spec,
      currency
    );

    const existing = normalizeStoreOrders(spec.orders, spec, currency);
    const nextOrders = [newOrder, ...existing].slice(0, 500);
    await persistOrders(auth.item.id, auth.item.slug, nextOrders, orderId);

    return NextResponse.json({ ok: true, order: newOrder, orders: nextOrders });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to create order' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await requireMenuOwner(id);
    if ('error' in auth) return auth.error;

    const body = await req.json().catch(() => ({}));
    const targetOrderId = String(body.orderId || '').trim();
    if (!targetOrderId) {
      return NextResponse.json({ error: 'orderId is required' }, { status: 400 });
    }

    const spec = auth.item.spec && typeof auth.item.spec === 'object' ? (auth.item.spec as any) : {};
    const existing = normalizeStoreOrders(spec.orders, spec, spec.currency || '$');
    const idx = existing.findIndex((o) => o.orderId.toLowerCase() === targetOrderId.toLowerCase());
    if (idx === -1) {
      return NextResponse.json({ error: `Order ${targetOrderId} not found` }, { status: 404 });
    }

    const current = existing[idx];
    const currency = current.currency || spec.currency || '$';

    const nextItems = Array.isArray(body.items)
      ? sanitizeIncomingItems(body.items, currency)
      : current.items;
    const nextTotalNumeric = Array.isArray(body.items)
      ? computeOrderTotalNumeric(nextItems, body.formattedTotal)
      : typeof body.totalNumeric === 'number' && Number.isFinite(body.totalNumeric)
      ? body.totalNumeric
      : current.totalNumeric;
    const nextFormattedTotal =
      typeof body.formattedTotal === 'string' && body.formattedTotal.trim()
        ? body.formattedTotal.trim().slice(0, 64)
        : Array.isArray(body.items)
        ? formatOrderCurrency(nextTotalNumeric, currency)
        : current.formattedTotal;

    const nextFulfillment =
      body.fulfillmentType === 'pickup' || body.fulfillmentType === 'delivery'
        ? body.fulfillmentType
        : current.fulfillmentType;

    const updatedOrder = normalizeOrderRecord(
      {
        ...current,
        status: body.status !== undefined ? normalizeOrderStatus(body.status) : current.status,
        customerName:
          body.customerName !== undefined
            ? (typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 120) : '') || current.customerName
            : current.customerName,
        customerPhone:
          body.customerPhone !== undefined
            ? typeof body.customerPhone === 'string'
              ? body.customerPhone.trim().slice(0, 60)
              : ''
            : current.customerPhone,
        customerEmail:
          body.customerEmail !== undefined
            ? (typeof body.customerEmail === 'string' ? body.customerEmail.trim().slice(0, 160) : '') || null
            : current.customerEmail,
        fulfillmentType: nextFulfillment,
        deliveryAddress:
          nextFulfillment === 'pickup'
            ? null
            : body.deliveryAddress !== undefined
            ? (typeof body.deliveryAddress === 'string' ? body.deliveryAddress.trim().slice(0, 300) : '') || null
            : current.deliveryAddress,
        notes:
          body.notes !== undefined
            ? (typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '') || null
            : current.notes,
        items: nextItems,
        itemCount: nextItems.reduce((acc, it) => acc + it.qty, 0),
        totalNumeric: nextTotalNumeric,
        formattedTotal: nextFormattedTotal,
        updatedAt: new Date().toISOString(),
      },
      spec,
      currency
    );

    const nextOrders = [...existing];
    nextOrders[idx] = updatedOrder;
    await persistOrders(auth.item.id, auth.item.slug, nextOrders, updatedOrder.orderId);

    return NextResponse.json({ ok: true, order: updatedOrder, orders: nextOrders });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update order' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await requireMenuOwner(id);
    if ('error' in auth) return auth.error;

    const urlOrderId = req.nextUrl.searchParams.get('orderId') || '';
    const body = await req.json().catch(() => ({}));
    const targetOrderId = String(urlOrderId || body.orderId || '').trim();
    if (!targetOrderId) {
      return NextResponse.json({ error: 'orderId is required' }, { status: 400 });
    }

    const spec = auth.item.spec && typeof auth.item.spec === 'object' ? (auth.item.spec as any) : {};
    const existing = normalizeStoreOrders(spec.orders, spec, spec.currency || '$');
    const nextOrders = existing.filter((o) => o.orderId.toLowerCase() !== targetOrderId.toLowerCase());

    if (nextOrders.length === existing.length) {
      return NextResponse.json({ error: `Order ${targetOrderId} not found` }, { status: 404 });
    }

    await persistOrders(auth.item.id, auth.item.slug, nextOrders, targetOrderId);
    return NextResponse.json({ ok: true, orders: nextOrders });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete order' }, { status: 500 });
  }
}
