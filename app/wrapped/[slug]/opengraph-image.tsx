import { ImageResponse } from 'next/og';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
export const alt = 'DynamicQR Wrapped Summary';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/**
 * Workstream J3: 1200x630 OpenGraph share image renderer for /wrapped/[slug].
 * Strictly reads pre-aggregated WrappedDocument / DailyScanRollup and respects
 * privacy flags (`showLocationsPublic` / `hideLabelsPublic`).
 */
export default async function WrappedOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug || '2026');
  const doc = await prisma.wrappedDocument.findUnique({ where: { slug } }).catch(() => null);

  const isPublic = Boolean(doc && doc.status === 'published' && doc.publicShareEnabled && !doc.revokedAt);
  const periodLabel = isPublic && doc?.periodLabel ? doc.periodLabel : slug.replace(/-/g, ' ').toUpperCase();
  const totalScans = isPublic && doc ? doc.totalScans : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px',
          background: 'linear-gradient(135deg, #080907 0%, #121F18 55%, #0D1410 100%)',
          color: '#FFFFFF',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: '22px',
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: '#34D399',
            fontWeight: 700,
          }}
        >
          <span>DynamicQR Wrapped</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ fontSize: '84px', fontWeight: 900, lineHeight: 1.0, letterSpacing: '-0.03em' }}>
            {totalScans > 0 ? `${totalScans.toLocaleString()} scans` : `${periodLabel} Wrapped`}
          </div>
          <div style={{ fontSize: '32px', color: 'rgba(255,255,255,0.75)' }}>
            {totalScans > 0
              ? `Year in Scans · ${periodLabel}`
              : 'Every scan, tap, and route captured across your dynamic QR codes.'}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '22px',
            color: 'rgba(255,255,255,0.55)',
          }}
        >
          <span>dynamicqr.co</span>
          <span>Privacy-safe summary</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
