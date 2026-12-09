import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { APP_URL } from '@/lib/config';
import { sendEmail } from '@/lib/email/send';
import {
  computeOrderTotalNumeric,
  normalizeOrderRecord,
  type StoreOrderItem,
} from '@/lib/catalog/orders';

export const dynamic = 'force-dynamic';

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const item = await prisma.microSaasItem.findUnique({
      where: { id },
    });

    if (!item || item.type !== 'menu' || !item.active) {
      return NextResponse.json({ error: 'Business profile not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      return NextResponse.json({ error: 'Order cart is empty' }, { status: 400 });
    }

    const customerName = String(body.customerName || '').trim().slice(0, 120);
    const customerPhone = String(body.customerPhone || '').trim().slice(0, 60);
    const customerEmail = String(body.customerEmail || '').trim().slice(0, 160);
    const fulfillmentType = body.fulfillmentType === 'pickup' ? 'pickup' : 'delivery';
    const deliveryAddress = String(body.deliveryAddress || '').trim().slice(0, 300);
    const notes = String(body.notes || '').trim().slice(0, 500);
    const currency = String(body.currency || (item.spec as any)?.currency || '$').slice(0, 8);
    const formattedTotal = String(body.formattedTotal || '').trim().slice(0, 64);

    if (!customerName || !customerPhone) {
      return NextResponse.json(
        { error: 'Please enter your name and phone / WhatsApp number.' },
        { status: 400 }
      );
    }

    const spec = item.spec && typeof item.spec === 'object' ? (item.spec as any) : {};

    const sanitizedItems: StoreOrderItem[] = rawItems.slice(0, 60).map((it: any) => ({
      id: String(it.id || ''),
      title: String(it.title || 'Item').slice(0, 140),
      subtitle: String(it.subtitle || '').slice(0, 180),
      description: String(it.description || '').slice(0, 400),
      price: String(it.price || '').slice(0, 40),
      imageUrl: typeof it.imageUrl === 'string' && it.imageUrl.trim() ? it.imageUrl.trim().slice(0, 600) : undefined,
      qty: Math.max(1, Math.min(999, Math.floor(Number(it.qty) || 1))),
      lineTotalFormatted: String(it.lineTotalFormatted || '').slice(0, 64),
    }));

    const orderId = `ORD-${Date.now().toString(36).toUpperCase()}`;
    const createdAt = new Date().toISOString();
    const totalNumeric = computeOrderTotalNumeric(sanitizedItems, formattedTotal);

    const rawRecord = {
      orderId,
      createdAt,
      status: 'pending',
      customerName,
      customerPhone,
      customerEmail: customerEmail || null,
      fulfillmentType,
      deliveryAddress: fulfillmentType === 'delivery' ? deliveryAddress : null,
      notes: notes || null,
      currency,
      formattedTotal,
      totalNumeric,
      itemCount: sanitizedItems.reduce((acc, it) => acc + it.qty, 0),
      items: sanitizedItems,
      source: 'storefront',
    };

    const orderRecord = normalizeOrderRecord(rawRecord, spec, currency);

    const existingOrders = Array.isArray(spec.orders) ? spec.orders : [];
    const nextOrders = [orderRecord, ...existingOrders].slice(0, 500);

    await prisma.$executeRaw`
      UPDATE "MicroSaasItem"
      SET "spec" = jsonb_set(COALESCE("spec"::jsonb, '{}'::jsonb), '{orders}', ${JSON.stringify(nextOrders)}::jsonb, true),
          "updatedAt" = NOW()
      WHERE "id" = ${item.id}
    `;

    const origin = `${req.headers.get('x-forwarded-proto') || 'https'}://${req.headers.get('host') || new URL(APP_URL).host}`;
    const profileUrl = `${origin}/m/${item.slug}`;
    const orderUrl = `${profileUrl}/${orderId}`;

    let emailSent = false;
    let emailError: string | null = null;

    const orderEmailEnabled = Boolean(spec.orderEmailEnabled);
    let destinationEmail =
      typeof spec.orderNotificationEmail === 'string'
        ? spec.orderNotificationEmail.trim()
        : '';

    if (orderEmailEnabled && !destinationEmail && item.userId) {
      const ownerUser = await prisma.user
        .findUnique({
          where: { id: item.userId },
          select: { email: true },
        })
        .catch(() => null);
      destinationEmail = ownerUser?.email?.trim() || '';
    }

    if (orderEmailEnabled && destinationEmail) {
      const rowsHtml = orderRecord.items
        .map(
          (it) => `
          <tr>
            <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;vertical-align:top;">
              <div style="font-weight:700;color:#11140F;font-size:13.5px;">${escapeHtml(it.title)}</div>
              ${it.subtitle ? `<div style="color:#4b5563;font-size:12px;margin-top:2px;">${escapeHtml(it.subtitle)}</div>` : ''}
              ${it.description && it.description !== it.subtitle ? `<div style="color:#6b7280;font-size:11.5px;margin-top:2px;">${escapeHtml(it.description)}</div>` : ''}
            </td>
            <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:center;font-weight:700;color:#11140F;font-size:13px;white-space:nowrap;">×${it.qty}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:700;color:#11140F;font-size:13px;white-space:nowrap;">${escapeHtml(it.lineTotalFormatted || it.price || '—')}</td>
          </tr>`
        )
        .join('');

      const html = `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:620px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:16px;background:#ffffff;">
          <div style="font-size:11px;font-weight:700;color:#2F6B4F;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">New Storefront Order • ${escapeHtml(orderId)}</div>
          <h2 style="margin:0 0 8px 0;color:#11140f;font-size:20px;">New Order for ${escapeHtml(item.title)}</h2>
          <p style="color:#4b5563;font-size:13px;line-height:1.5;margin:0 0 14px 0;">
            A customer just submitted an itemized order via <a href="${profileUrl}" style="color:#2F6B4F;font-weight:600;">${escapeHtml(profileUrl)}</a>.
          </p>

          <div style="margin-bottom:18px;">
            <a href="${orderUrl}" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#2F6B4F;color:#ffffff;font-weight:700;font-size:13px;text-decoration:none;">
              Open &amp; Manage Order ${escapeHtml(orderId)} →
            </a>
          </div>

          <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px;margin-bottom:18px;">
            <p style="margin:0 0 6px 0;font-size:13px;color:#111827;"><strong>Customer:</strong> ${escapeHtml(customerName)}</p>
            <p style="margin:0 0 6px 0;font-size:13px;color:#111827;"><strong>Phone / WhatsApp:</strong> ${escapeHtml(customerPhone)}</p>
            ${customerEmail ? `<p style="margin:0 0 6px 0;font-size:13px;color:#111827;"><strong>Email:</strong> ${escapeHtml(customerEmail)}</p>` : ''}
            <p style="margin:0 0 6px 0;font-size:13px;color:#111827;"><strong>Fulfillment:</strong> ${fulfillmentType === 'pickup' ? 'Store Pickup' : 'Delivery'}</p>
            ${fulfillmentType === 'delivery' && deliveryAddress ? `<p style="margin:0 0 6px 0;font-size:13px;color:#111827;"><strong>Delivery Address:</strong> ${escapeHtml(deliveryAddress)}</p>` : ''}
            ${notes ? `<p style="margin:0;font-size:13px;color:#111827;"><strong>Customer Notes:</strong> ${escapeHtml(notes)}</p>` : ''}
          </div>

          <table style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;margin-bottom:16px;">
            <thead>
              <tr style="background:#f3f4f6;">
                <th style="padding:10px 12px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:#4b5563;">Item &amp; Details</th>
                <th style="padding:10px 8px;text-align:center;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:#4b5563;">Qty</th>
                <th style="padding:10px 12px;text-align:right;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:#4b5563;">Subtotal</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>

          <div style="display:flex;justify-content:space-between;align-items:center;background:#11140F;color:#ffffff;padding:14px 18px;border-radius:12px;">
            <span style="font-size:13px;font-weight:600;">Total (${orderRecord.itemCount} ${orderRecord.itemCount === 1 ? 'item' : 'items'})</span>
            <span style="font-size:18px;font-weight:800;margin-left:12px;">${escapeHtml(orderRecord.formattedTotal || 'Quote / Custom')}</span>
          </div>
        </div>
      `;

      const res = await sendEmail({
        to: destinationEmail,
        replyTo: customerEmail || undefined,
        subject: `New Order ${orderId} (${orderRecord.formattedTotal || `${orderRecord.itemCount} items`}) — ${item.title}`,
        html,
      });
      emailSent = res.success;
      if (!res.success && res.error) {
        emailError = String(res.error);
      }
    }

    return NextResponse.json({
      ok: true,
      orderId,
      orderUrl,
      order: orderRecord,
      emailSent,
      emailError,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to place order' },
      { status: 500 }
    );
  }
}
