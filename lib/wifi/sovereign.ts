import crypto from 'node:crypto';

export interface WifiSpecLike {
  ssid?: string | null;
  password?: string | null;
  authType?: string | null;
  isHidden?: boolean | null;
  welcomeMessage?: string | null;
  location?: string | null;
  bannerUrl?: string | null;
  logoUrl?: string | null;
  wifiQrString?: string | null;
  showBranding?: boolean | null;
  sovereignMode?: boolean | null;
  revoked?: boolean | null;
  accessCode?: string | null;
  expiresAt?: string | null;
  maxConnections?: number | null;
}

export type SovereignGateBlock =
  | { allowed: true; requiresAccessCode: boolean }
  | {
      allowed: false;
      status: 403 | 410;
      code:
        | 'wifi_inactive'
        | 'wifi_revoked'
        | 'wifi_expired'
        | 'limit_reached'
        | 'credentials_removed'
        | 'invalid_access_code';
      message: string;
    };

export function escapeWifiQrField(value: string): string {
  return String(value ?? '')
    .replace(/[\r\n\0]/g, '')
    .replace(/([\\;,:"])/g, '\\$1');
}

export function buildWifiQrPayload(spec: {
  authType?: string | null;
  ssid: string;
  password?: string | null;
  isHidden?: boolean | null;
}): string {
  const rawAuth = String(spec.authType || 'WPA').trim();
  const authType =
    rawAuth.toLowerCase() === 'nopass'
      ? 'nopass'
      : rawAuth.toUpperCase() === 'WEP'
      ? 'WEP'
      : 'WPA';
  const pass = authType === 'nopass' ? '' : escapeWifiQrField(String(spec.password || ''));
  return `WIFI:T:${authType};S:${escapeWifiQrField(spec.ssid)};P:${pass};H:${spec.isHidden ? 'true' : 'false'};;`;
}

export function safeCompareSecret(provided: string, expected: string): boolean {
  const a = Buffer.from(String(provided || ''), 'utf8');
  const b = Buffer.from(String(expected || ''), 'utf8');
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Evaluates live sovereign revocation, expiry, connection cap, credential presence,
 * and optional access-code gate for a Wi-Fi card.
 */
export function evaluateWifiSovereignAccess(params: {
  active: boolean;
  scansCount: number;
  spec: WifiSpecLike;
  accessCode?: string | null;
  requireCodeMatch?: boolean;
  now?: Date;
}): SovereignGateBlock {
  const { active, scansCount, spec, accessCode, requireCodeMatch = false, now = new Date() } = params;

  if (!active) {
    return {
      allowed: false,
      status: 403,
      code: 'wifi_inactive',
      message: 'This Wi-Fi access card is paused or unpublished by its owner.',
    };
  }
  if (spec.revoked) {
    return {
      allowed: false,
      status: 403,
      code: 'wifi_revoked',
      message: 'Access to this Wi-Fi network has been revoked by the owner.',
    };
  }
  if (spec.expiresAt) {
    const expMs = Date.parse(spec.expiresAt);
    if (Number.isFinite(expMs) && expMs <= now.getTime()) {
      return {
        allowed: false,
        status: 410,
        code: 'wifi_expired',
        message: 'This Wi-Fi access card has expired.',
      };
    }
  }
  const maxConn = typeof spec.maxConnections === 'number' && Number.isFinite(spec.maxConnections) ? spec.maxConnections : 0;
  if (maxConn > 0 && scansCount >= maxConn) {
    return {
      allowed: false,
      status: 410,
      code: 'limit_reached',
      message: 'This Wi-Fi access card has reached its maximum scan limit.',
    };
  }

  const rawAuth = String(spec.authType || 'WPA').trim().toLowerCase();
  const hasPassword = Boolean(String(spec.password || '').trim());
  if (rawAuth !== 'nopass' && !hasPassword) {
    return {
      allowed: false,
      status: 410,
      code: 'credentials_removed',
      message: 'The Wi-Fi password has been removed by the owner.',
    };
  }

  const expectedCode = String(spec.accessCode || '').trim();
  const requiresAccessCode = Boolean(expectedCode);
  if (requiresAccessCode && requireCodeMatch) {
    if (!safeCompareSecret(String(accessCode || '').trim(), expectedCode)) {
      return {
        allowed: false,
        status: 403,
        code: 'invalid_access_code',
        message: 'Incorrect guest access code. Please try again.',
      };
    }
  }

  return { allowed: true, requiresAccessCode };
}

function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates an Apple Configuration Profile (.mobileconfig) plist XML for one-tap
 * Wi-Fi provisioning on iOS, iPadOS, and macOS.
 */
export function buildAppleWifiMobileConfig(params: {
  id: string;
  slug: string;
  ssid: string;
  password?: string;
  authType?: string;
  isHidden?: boolean;
  displayName?: string;
}): string {
  const rawAuth = String(params.authType || 'WPA').trim().toLowerCase();
  const encryptionType = rawAuth === 'nopass' ? 'None' : rawAuth === 'wep' ? 'WEP' : 'WPA';
  const safeSlug = params.slug.replace(/[^a-zA-Z0-9-]/g, '-').slice(0, 48) || 'wifi';
  const payloadUuid = crypto.randomUUID().toUpperCase();
  const rootUuid = crypto.randomUUID().toUpperCase();
  const title = params.displayName || params.ssid;

  const passwordBlock =
    encryptionType === 'None'
      ? ''
      : `\n        <key>Password</key>\n        <string>${escapeXml(String(params.password || ''))}</string>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>AutoJoin</key>
      <true/>
      <key>EncryptionType</key>
      <string>${encryptionType}</string>
      <key>HIDDEN_NETWORK</key>
      <${params.isHidden ? 'true' : 'false'}/>${passwordBlock}
      <key>PayloadDescription</key>
      <string>Configures Wi-Fi access for ${escapeXml(params.ssid)}</string>
      <key>PayloadDisplayName</key>
      <string>Wi-Fi: ${escapeXml(params.ssid)}</string>
      <key>PayloadIdentifier</key>
      <string>com.dynamicqr.wifi.${safeSlug}.payload</string>
      <key>PayloadType</key>
      <string>com.apple.wifi.managed</string>
      <key>PayloadUUID</key>
      <string>${payloadUuid}</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>SSID_STR</key>
      <string>${escapeXml(params.ssid)}</string>
    </dict>
  </array>
  <key>PayloadDisplayName</key>
  <string>${escapeXml(title)} Guest Wi-Fi</string>
  <key>PayloadIdentifier</key>
  <string>com.dynamicqr.wifi.${safeSlug}.${params.id.slice(-8)}</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>${rootUuid}</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;
}
