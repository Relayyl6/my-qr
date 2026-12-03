'use client';

import { useEffect, useState } from 'react';
import {
  DEFAULT_QR_SHAPE_CONFIG,
  QrBodyShape,
  QrEyeBallShape,
  QrEyeFrameShape,
  QrShapeConfig,
} from './qrShapeEngine';

const STORAGE_PREFIX = 'dqr_shape_v1_';
const GLOBAL_DEFAULT_KEY = 'dqr_shape_v1_default';
const SHAPE_EVENT = 'dynamicqr-shape-updated';

function parseShape(raw: string | null): QrShapeConfig | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      bodyShape: (parsed.bodyShape as QrBodyShape) || 'square',
      eyeFrameShape: (parsed.eyeFrameShape as QrEyeFrameShape) || 'square',
      eyeBallShape: (parsed.eyeBallShape as QrEyeBallShape) || 'square',
    };
  } catch {
    return null;
  }
}

export function getStoredQrShape(key?: string): QrShapeConfig {
  if (typeof window === 'undefined') return DEFAULT_QR_SHAPE_CONFIG;
  try {
    if (key) {
      const specific = parseShape(window.localStorage.getItem(`${STORAGE_PREFIX}${key}`));
      if (specific) return specific;
    }
    const globalDef = parseShape(window.localStorage.getItem(GLOBAL_DEFAULT_KEY));
    return globalDef || DEFAULT_QR_SHAPE_CONFIG;
  } catch {
    return DEFAULT_QR_SHAPE_CONFIG;
  }
}

export function setStoredQrShape(shape: QrShapeConfig, key?: string) {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(shape);
    if (key) {
      window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, serialized);
    }
    window.localStorage.setItem(GLOBAL_DEFAULT_KEY, serialized);
    window.dispatchEvent(new CustomEvent(SHAPE_EVENT, { detail: { key, shape } }));
  } catch {
    // Ignore storage quota errors
  }
}

export function useQrShapePreference(key?: string): [QrShapeConfig, (next: QrShapeConfig) => void] {
  const [shape, setShapeState] = useState<QrShapeConfig>(DEFAULT_QR_SHAPE_CONFIG);

  useEffect(() => {
    setShapeState(getStoredQrShape(key));

    const handleUpdate = (e: Event) => {
      const custom = e as CustomEvent<{ key?: string; shape: QrShapeConfig }>;
      if (!key || !custom.detail?.key || custom.detail.key === key) {
        setShapeState(custom.detail?.shape || getStoredQrShape(key));
      }
    };

    window.addEventListener(SHAPE_EVENT, handleUpdate);
    return () => window.removeEventListener(SHAPE_EVENT, handleUpdate);
  }, [key]);

  const updateShape = (next: QrShapeConfig) => {
    setShapeState(next);
    setStoredQrShape(next, key);
  };

  return [shape, updateShape];
}
