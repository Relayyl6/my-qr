'use client';

import { useEffect } from 'react';
import type { ScanRecordStatus } from '@/lib/analytics/microSaasScan';

export default function MicroSaasTelemetryBeacon({
  itemId,
  ssrHitStatus = 'ignored',
}: {
  itemId: string;
  ssrHitStatus?: ScanRecordStatus;
}) {
  // If SSR already recorded or debounced this visit, client beacons may ONLY upgrade precision metadata
  // and must NEVER double-increment `scansCount`.
  const upgradeOnly = ssrHitStatus === 'recorded' || ssrHitStatus === 'debounced';

  useEffect(() => {
    if (!itemId || typeof window === 'undefined') return;
    if (navigator.webdriver || !navigator.cookieEnabled) return;

    let timezone: string | null = null;
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    } catch {
      timezone = null;
    }

    const sendHit = () => {
      fetch('/api/telemetry/microsaas-hit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId,
          upgradeOnly,
          timezone,
        }),
      }).catch(() => {});
    };

    const dedupeKey = `dqr_ms_hit_${itemId}`;
    const lastSent = Number(sessionStorage.getItem(dedupeKey) || '0');
    const shouldFireInitial = !lastSent || Date.now() - lastSent > 15_000;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let onPrerenderChange: (() => void) | null = null;

    const runInitialBeacon = () => {
      if (!shouldFireInitial) return;
      timer = setTimeout(() => {
        sessionStorage.setItem(dedupeKey, String(Date.now()));
        sendHit();
      }, 220);
    };

    if ((document as unknown as { prerendering?: boolean }).prerendering) {
      onPrerenderChange = () => runInitialBeacon();
      document.addEventListener('prerenderingchange', onPrerenderChange, { once: true });
    } else {
      runInitialBeacon();
    }

    return () => {
      if (timer) clearTimeout(timer);
      if (onPrerenderChange) {
        document.removeEventListener('prerenderingchange', onPrerenderChange);
      }
    };
  }, [itemId, upgradeOnly]);

  return null;
}
