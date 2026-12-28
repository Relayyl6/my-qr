'use client';

/**
 * Prioritized image warm-up list for the home & product tour experience.
 * Assets download and decode asynchronously in small idle batches so they
 * never block First Paint / LCP, yet are already decoded in memory before
 * the user scrolls to any section or switches tabs.
 */
const PRIORITY_IMAGES: ReadonlyArray<ReadonlyArray<string>> = [
  // Wave 1: Hero & primary above/near-fold
  [
    '/images/earth-q.png',
    '/images/dashboard-preview-light.jpg',
    '/images/dashboard-preview-dark.jpg',
    '/images/hero-hills.png',
  ],
  // Wave 2: Platform suite gallery (all 6 tools)
  [
    '/images/tool-storefront.jpg',
    '/images/tool-vcard.jpg',
    '/images/tool-mailing.png',
    '/images/tool-shortener.png',
    '/images/tool-wifi.png',
    '/images/tool-visual-builder.jpg',
  ],
  // Wave 3: Growth tree sequence
  [
    '/images/tree-growth-1-seed.webp',
    '/images/tree-growth-2-sprout.webp',
    '/images/tree-growth-3-seedling.webp',
    '/images/tree-growth-4-sapling.webp',
    '/images/tree-growth-5-bloom.webp',
    '/images/tree-growth-6-fruit.webp',
  ],
  // Wave 4: Device frames & remaining showcase imagery
  [
    '/images/mock-iphone.png',
    '/images/mock-pixel.png',
    '/images/mock-macbook.png',
    '/images/creation-hands.png',
    '/images/ancient-bridge-landscape.jpg',
    '/images/workspace-overview-real.jpg',
    '/images/workspace-microsaas-showcase.png',
    '/images/tool-pages.png',
  ],
];

declare global {
  interface Window {
    __dqrPreloadedImages?: Map<string, HTMLImageElement>;
    __dqrPreloadStarted?: boolean;
  }
}

function loadAndDecode(src: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve();
      return;
    }
    if (!window.__dqrPreloadedImages) {
      window.__dqrPreloadedImages = new Map();
    }
    if (window.__dqrPreloadedImages.has(src)) {
      resolve();
      return;
    }

    const img = new Image();
    img.decoding = 'async';
    img.fetchPriority = 'low';
    window.__dqrPreloadedImages.set(src, img);

    const done = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };

    img.onload = done;
    img.onerror = () => resolve();
    img.src = src;
  });
}

function scheduleIdle(fn: () => void, timeout = 250): void {
  if (typeof window === 'undefined') return;
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
  if (typeof ric === 'function') {
    ric(fn, { timeout });
  } else {
    window.setTimeout(fn, 80);
  }
}

/**
 * Starts silent background preloading & decoding of all landing/product-tour images.
 * Safe to call multiple times (runs only once per browser tab).
 * Honors Data Saver (`navigator.connection.saveData`).
 */
export function warmLandingImages(): void {
  if (typeof window === 'undefined' || window.__dqrPreloadStarted) return;
  const conn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;

  window.__dqrPreloadStarted = true;

  const runWaves = async () => {
    for (const wave of PRIORITY_IMAGES) {
      await Promise.all(wave.map((src) => loadAndDecode(src)));
    }
  };

  scheduleIdle(() => {
    void runWaves();
  }, 400);
}
