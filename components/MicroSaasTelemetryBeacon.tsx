'use client';

import { useEffect, useRef } from 'react';
import { getClientCoordinates, hasCalibratedGeoCookie } from '@/lib/telemetry/clientGeo';
import type { ScanRecordStatus } from '@/lib/analytics/microSaasScan';

export default function MicroSaasTelemetryBeacon({
  itemId,
  ssrHitStatus = 'ignored',
}: {
  itemId: string;
  ssrHitStatus?: ScanRecordStatus;
}) {
  const sentGeoRef = useRef(false);
  // If SSR already recorded or debounced this visit, client beacons may ONLY upgrade precision metadata
  // and must NEVER double-increment `scansCount`, even minutes later on user click.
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

    const sendHit = (lat?: number, lng?: number) => {
      fetch('/api/telemetry/microsaas-hit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId,
          upgradeOnly,
          clientLat: typeof lat === 'number' ? lat : undefined,
          clientLng: typeof lng === 'number' ? lng : undefined,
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
      timer = setTimeout(() => {
        if (navigator.permissions?.query) {
          navigator.permissions
            .query({ name: 'geolocation' as PermissionName })
            .then((status) => {
              if (status.state === 'granted') {
                getClientCoordinates()
                  .then((fix) => {
                    sentGeoRef.current = true;
                    sessionStorage.setItem(dedupeKey, String(Date.now()));
                    sendHit(fix.lat, fix.lng);
                  })
                  .catch(() => {
                    if (shouldFireInitial) {
                      sessionStorage.setItem(dedupeKey, String(Date.now()));
                      sendHit();
                    }
                  });
              } else if (shouldFireInitial) {
                sessionStorage.setItem(dedupeKey, String(Date.now()));
                sendHit();
              }
            })
            .catch(() => {
              if (shouldFireInitial) {
                sessionStorage.setItem(dedupeKey, String(Date.now()));
                sendHit();
              }
            });
        } else if (shouldFireInitial) {
          sessionStorage.setItem(dedupeKey, String(Date.now()));
          sendHit();
        }
      }, 220);
    };

    if ((document as any).prerendering) {
      onPrerenderChange = () => runInitialBeacon();
      document.addEventListener('prerenderingchange', onPrerenderChange, { once: true });
    } else {
      runInitialBeacon();
    }

    // If not yet GPS-calibrated, capture location cleanly on first tap/click (always upgradeOnly so clicks never double-count)
    const onGesture = () => {
      document.removeEventListener('click', onGesture);
      document.removeEventListener('touchstart', onGesture);
      if (sentGeoRef.current || hasCalibratedGeoCookie()) return;
      getClientCoordinates()
        .then((fix) => {
          sentGeoRef.current = true;
          fetch('/api/telemetry/microsaas-hit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              itemId,
              upgradeOnly: true,
              clientLat: fix.lat,
              clientLng: fix.lng,
              timezone,
            }),
          }).catch(() => {});
        })
        .catch(() => {});
    };

    if (!hasCalibratedGeoCookie()) {
      document.addEventListener('click', onGesture, { once: true, passive: true });
      document.addEventListener('touchstart', onGesture, { once: true, passive: true });
    }

    return () => {
      if (timer) clearTimeout(timer);
      if (onPrerenderChange) {
        document.removeEventListener('prerenderingchange', onPrerenderChange);
      }
      document.removeEventListener('click', onGesture);
      document.removeEventListener('touchstart', onGesture);
    };
  }, [itemId, upgradeOnly]);

  return null;
}
