import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { generateBase62Code } from '@/lib/short-url';
import { evaluateQrScannability } from '@/lib/qr/scannability';
import { getPlanEntitlements } from '@/lib/plans';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/wifi (Appendix E9)
 * Write-only Wi-Fi credential encoding: returns `{ password: { set: true }, qr: { payload_kind: 'wifi_direct', svg } }`.
 * Never echoes plaintext password back in any API response.
 */
export const POST = withProblemHandler('v1/wifi POST', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'links:write');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const body = (await req.json().catch(() => null)) as {
    ssid?: string;
    password?: string;
    security?: 'WPA' | 'WEP' | 'nopass';
    hidden?: boolean;
    title?: string;
  } | null;

  const ssid = body?.ssid?.trim() || '';
  if (!ssid || ssid.length > 64) {
    return problemResponse({
      code: 'validation_error',
      title: 'Invalid SSID',
      status: 422,
      detail: 'A Wi-Fi network SSID (1-64 characters) is required.',
    });
  }

  const rawSecurity = body?.security || (body?.password ? 'WPA' : 'nopass');
  if (!['WPA', 'WEP', 'nopass'].includes(rawSecurity)) {
    return problemResponse({
      code: 'validation_error',
      title: 'Invalid Wi-Fi security type',
      status: 422,
      detail: 'Security must be one of: WPA, WEP, nopass.',
    });
  }
  const security = rawSecurity as 'WPA' | 'WEP' | 'nopass';
  const rawPassword = typeof body?.password === 'string' ? body.password.slice(0, 128) : '';
  const hidden = Boolean(body?.hidden);
  const esc = (s: string) => s.replace(/[\r\n\0]/g, '').replace(/([\\;,:"])/g, '\\$1');
  const wifiPayload = `WIFI:T:${security};S:${esc(ssid)};P:${security === 'nopass' ? '' : esc(rawPassword)};H:${hidden ? 'true' : 'false'};;`;

  const svg = await QRCode.toString(wifiPayload, {
    type: 'svg',
    margin: 4,
    errorCorrectionLevel: 'M',
    color: { dark: '#11140F', light: '#FFFFFF' },
  });
  const scannability = evaluateQrScannability({
    fgHex: '#11140F',
    bgHex: '#FFFFFF',
    quietZoneModules: 4,
    logoCoveragePct: 0,
    errorCorrection: 'M',
  });

  if (auth.actor.environment === 'sandbox') {
    return problemResponse({
      code: 'sandbox_restricted',
      title: 'Sandbox keys cannot create live Wi-Fi QR items',
      status: 403,
      detail: 'Use a live API key or session cookie to create persistent Wi-Fi QR codes.',
    });
  }

  const maxWifi = getPlanEntitlements(auth.actor.tier).microsaas.wifi;
  if (maxWifi !== null && maxWifi !== undefined) {
    const existingCount = await prisma.microSaasItem.count({
      where: { userId: auth.actor.workspaceOwnerId, type: 'wifi', active: true },
    });
    if (existingCount >= maxWifi) {
      return problemResponse({
        code: 'limit_reached',
        title: 'Wi-Fi QR limit reached',
        status: 402,
        detail: `Your ${auth.actor.tier} plan allows up to ${maxWifi} active Wi-Fi QR items.`,
      });
    }
  }

  const slug = `wifi-${generateBase62Code(6).toLowerCase()}`;
  const item = await prisma.microSaasItem.create({
    data: {
      userId: auth.actor.workspaceOwnerId,
      type: 'wifi',
      title: (body?.title || `${ssid} Guest Wi-Fi`).slice(0, 80),
      slug,
      slugFold: slug.toLowerCase(),
      qrPayloadKind: 'wifi_direct',
      spec: {
        ssid,
        security,
        hidden,
        passwordSet: Boolean(body?.password),
      } as any,
    },
  });

  return NextResponse.json(
    {
      data: {
        id: item.id,
        slug: item.slug,
        title: item.title,
        ssid,
        security,
        hidden,
        password: { set: Boolean(body?.password) },
        qr: {
          payload_kind: 'wifi_direct',
          scannability,
          svg,
        },
      },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    },
    { status: 201 }
  );
});
