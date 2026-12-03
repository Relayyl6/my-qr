'use client';

export interface ClientGeoFix {
  lat: number;
  lng: number;
  accuracy: number;
}

export function getTelemetrySessionId(): string | null {
  if (typeof sessionStorage === 'undefined') return null;
  return sessionStorage.getItem('dqr_sid');
}

export function hasCalibratedGeoCookie(): boolean {
  if (typeof document === 'undefined') return false;
  return /(?:^|;\s*)dqr_pgeo=/.test(document.cookie);
}

/**
 * Attempts browser geolocation with high accuracy first, then automatically
 * falls back to OS/Wi-Fi network positioning (`enableHighAccuracy: false`)
 * when desktop laptops/PCs lack GPS hardware and return POSITION_UNAVAILABLE or TIMEOUT.
 */
export function getClientCoordinates(): Promise<ClientGeoFix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Browser geolocation unavailable on this device.'));
      return;
    }

    const requestLowAccuracy = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          });
        },
        (err) => {
          reject(err);
        },
        { enableHighAccuracy: false, timeout: 7000, maximumAge: 300000 }
      );
    };

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        // Code 1 = PERMISSION_DENIED; codes 2/3 = POSITION_UNAVAILABLE / TIMEOUT -> retry Wi-Fi positioning
        if (err && err.code !== 1) {
          requestLowAccuracy();
        } else {
          reject(err);
        }
      },
      { enableHighAccuracy: true, timeout: 4500, maximumAge: 120000 }
    );
  });
}
