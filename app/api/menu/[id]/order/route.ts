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

    // Atomic prepend prevents dropping concurrent customer orders
    await prisma.$executeRaw`
      UPDATE "MicroSaasItem"
      SET "spec" = jsonb_set(
        COALESCE("spec"::jsonb, '{}'::jsonb),
        '{orders}',
        (
          SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb)
          FROM (
            SELECT elem
            FROM jsonb_array_elements(
              jsonb_build_array(${JSON.stringify(orderRecord)}::jsonb) ||
              CASE
                WHEN jsonb_typeof(COALESCE("spec"::jsonb->'orders', '[]'::jsonb)) = 'array'
                THEN "spec"::jsonb->'orders'
                ELSE '[]'::jsonb
              END
            ) WITH ORDINALITY AS t(elem, ord)
            ORDER BY ord
            LIMIT 500
          ) sub
        ),
        true
      ),
      "updatedAt" = NOW()
      WHERE "id" = ${item.id}
    `;

    // Use authoritative APP_URL (never trust spoofable Host/X-Forwarded-Proto headers in merchant emails)
    const origin = APP_URL.replace(/\/+$/, '');
    const profileUrl = `${origin}/m/${encodeURIComponent(item.slug)}`;
    const orderUrl = `${profileUrl}/${encodeURIComponent(orderId)}`;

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
      const { sendEmail, renderEmailLayout } = await import('@/lib/email/send');
      const rowsHtml = orderRecord.items
        .map(
          (it) => `
          <tr>
            <td style="padding:12px 14px;border-bottom:1px solid #ECEEE9;vertical-align:top;">
              <div style="font-weight:700;color:#11140F;font-size:14px;">${escapeHtml(it.title)}</div>
              ${it.subtitle ? `<div style="color:#4B5563;font-size:12.5px;margin-top:2px;">${escapeHtml(it.subtitle)}</div>` : ''}
              ${it.description && it.description !== it.subtitle ? `<div style="color:#6B7280;font-size:12px;margin-top:2px;">${escapeHtml(it.description)}</div>` : ''}
            </td>
            <td style="padding:12px 10px;border-bottom:1px solid #ECEEE9;text-align:center;font-weight:600;color:#374151;font-size:13px;white-space:nowrap;">&times;${it.qty}</td>
            <td style="padding:12px 14px;border-bottom:1px solid #ECEEE9;text-align:right;font-weight:700;color:#11140F;font-size:13.5px;white-space:nowrap;">${escapeHtml(it.lineTotalFormatted || it.price || '—')}</td>
          </tr>`
        )
        .join('');

      const html = renderEmailLayout({
        brandName: item.title,
        eyebrow: `Order ${orderId}`,
        title: `New order for ${item.title}`,
        preheader: `${orderRecord.itemCount} item(s) · ${orderRecord.formattedTotal || 'Quote'} from ${customerName}`,
        bodyHtml: `
          <p style="margin:0 0 18px;color:#374151;">
            A customer submitted an order from <a href="${profileUrl}" style="color:#2F6B4F;font-weight:600;text-decoration:underline;">${escapeHtml(profileUrl)}</a>.
          </p>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7F8F5;border:1px solid #E4E6E0;border-radius:12px;margin:0 0 18px;">
            <tr>
              <td style="padding:14px 16px;font-size:13.5px;line-height:1.65;color:#374151;">
                <div><strong style="color:#11140F;">Customer:</strong> ${escapeHtml(customerName)}</div>
                <div><strong style="color:#11140F;">Phone / WhatsApp:</strong> ${escapeHtml(customerPhone)}</div>
                ${customerEmail ? `<div><strong style="color:#11140F;">Email:</strong> ${escapeHtml(customerEmail)}</div>` : ''}
                <div><strong style="color:#11140F;">Fulfillment:</strong> ${fulfillmentType === 'pickup' ? 'Store Pickup' : 'Delivery'}</div>
                ${fulfillmentType === 'delivery' && deliveryAddress ? `<div><strong style="color:#11140F;">Delivery Address:</strong> ${escapeHtml(deliveryAddress)}</div>` : ''}
                ${notes ? `<div><strong style="color:#11140F;">Notes:</strong> ${escapeHtml(notes)}</div>` : ''}
              </td>
            </tr>
          </table>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #E4E6E0;border-radius:12px;overflow:hidden;border-collapse:separate;border-spacing:0;margin:0 0 16px;">
            <thead>
              <tr style="background:#F7F8F5;">
                <th style="padding:10px 14px;text-align:left;font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:uppercase;letter-spacing:0.06em;color:#6B7280;border-bottom:1px solid #E4E6E0;">Item</th>
                <th style="padding:10px 10px;text-align:center;font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:uppercase;letter-spacing:0.06em;color:#6B7280;border-bottom:1px solid #E4E6E0;">Qty</th>
                <th style="padding:10px 14px;text-align:right;font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:uppercase;letter-spacing:0.06em;color:#6B7280;border-bottom:1px solid #E4E6E0;">Subtotal</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#11140F;border-radius:12px;">
            <tr>
              <td style="padding:14px 18px;font-size:13.5px;font-weight:600;color:#D1D5DB;">Total (${orderRecord.itemCount} ${orderRecord.itemCount === 1 ? 'item' : 'items'})</td>
              <td align="right" style="padding:14px 18px;font-size:18px;font-weight:800;color:#FFFFFF;">${escapeHtml(orderRecord.formattedTotal || 'Quote / Custom')}</td>
            </tr>
          </table>
        `,
        ctaLabel: `Open Order ${orderId}`,
        ctaUrl: orderUrl,
        footerHtml: `Order notification from ${escapeHtml(item.title)} &middot; <a href="${profileUrl}" style="color:#6B7280;text-decoration:underline;">View Storefront</a>`,
      });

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
