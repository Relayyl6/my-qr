'use client';

import { useEffect, useRef } from 'react';
import { getClientCoordinates, hasCalibratedGeoCookie } from '@/lib/telemetry/clientGeo';

export default function MicroSaasTelemetryBeacon({ itemId }: { itemId: string }) {
  const sentGeoRef = useRef(false);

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
          clientLat: typeof lat === 'number' ? lat : undefined,
          clientLng: typeof lng === 'number' ? lng : undefined,
          timezone,
        }),
      }).catch(() => {});
    };

    // Guard against React StrictMode duplicate initial beacon inside 15s
    const dedupeKey = `dqr_ms_hit_${itemId}`;
    const lastSent = Number(sessionStorage.getItem(dedupeKey) || '0');
    const shouldFireInitial = !lastSent || Date.now() - lastSent > 15_000;

    const timer = setTimeout(() => {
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

    // If not yet GPS-calibrated, capture location cleanly on first tap/click
    const onGesture = () => {
      document.removeEventListener('click', onGesture);
      document.removeEventListener('touchstart', onGesture);
      if (sentGeoRef.current || hasCalibratedGeoCookie()) return;
      getClientCoordinates()
        .then((fix) => {
          sentGeoRef.current = true;
          sendHit(fix.lat, fix.lng);
        })
        .catch(() => {});
    };

    if (!hasCalibratedGeoCookie()) {
      document.addEventListener('click', onGesture, { once: true, passive: true });
      document.addEventListener('touchstart', onGesture, { once: true, passive: true });
    }

    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', onGesture);
      document.removeEventListener('touchstart', onGesture);
    };
  }, [itemId]);

  return null;
}
