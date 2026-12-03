'use client';

import React, { useMemo } from 'react';
import {
  buildBodyPathFromGrid,
  buildSingleEyeBallPath,
  buildSingleEyeFramePath,
  DEFAULT_QR_SHAPE_CONFIG,
  ModuleGridAccessor,
  QR_BODY_SHAPES,
  QR_EYE_BALL_SHAPES,
  QR_EYE_FRAME_SHAPES,
  QrBodyShape,
  QrEyeBallShape,
  QrEyeFrameShape,
  QrShapeConfig,
} from '@/lib/qr/qrShapeEngine';
import { RotateCcw } from 'lucide-react';

// Deterministic 6x6 QR body sample matrix producing a rich visual preview thumbnail (mirrors screenshot aesthetic)
const SAMPLE_MATRIX = [
  [1, 0, 1, 1, 0, 1],
  [1, 1, 0, 1, 1, 0],
  [0, 1, 1, 0, 1, 1],
  [1, 0, 1, 1, 0, 1],
  [0, 1, 0, 1, 1, 0],
  [1, 1, 0, 0, 1, 1],
];

const SAMPLE_GRID: ModuleGridAccessor = {
  size: 6,
  get: (r, c) => Boolean(SAMPLE_MATRIX[r]?.[c]),
};

interface QrShapeSelectorProps {
  value: QrShapeConfig;
  onChange: (next: QrShapeConfig) => void;
  compact?: boolean;
}

export default function QrShapeSelector({ value, onChange, compact = false }: QrShapeSelectorProps) {
  const bodyPreviews = useMemo(
    () =>
      QR_BODY_SHAPES.map((opt) => ({
        ...opt,
        d: buildBodyPathFromGrid(SAMPLE_GRID, opt.id, 0, 0),
      })),
    []
  );

  const eyeFramePreviews = useMemo(
    () =>
      QR_EYE_FRAME_SHAPES.map((opt) => ({
        ...opt,
        d: buildSingleEyeFramePath(opt.id, 0, 0),
      })),
    []
  );

  const eyeBallPreviews = useMemo(
    () =>
      QR_EYE_BALL_SHAPES.map((opt) => ({
        ...opt,
        d: buildSingleEyeBallPath(opt.id, 0, 0),
      })),
    []
  );

  const isDefault =
    value.bodyShape === 'square' &&
    value.eyeFrameShape === 'square' &&
    value.eyeBallShape === 'square';

  const setBodyShape = (bodyShape: QrBodyShape) => onChange({ ...value, bodyShape });
  const setEyeFrameShape = (eyeFrameShape: QrEyeFrameShape) => onChange({ ...value, eyeFrameShape });
  const setEyeBallShape = (eyeBallShape: QrEyeBallShape) => onChange({ ...value, eyeBallShape });

  const gridClass = compact
    ? 'grid grid-cols-5 sm:grid-cols-6 gap-1.5'
    : 'grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2';

  const tileSizeClass = compact ? 'h-11 p-1.5' : 'h-12 sm:h-[52px] p-2';

  return (
    <div className="space-y-4">
      {!isDefault && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => onChange(DEFAULT_QR_SHAPE_CONFIG)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset to classic square
          </button>
        </div>
      )}

      {/* 1. Body Shape */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11.5px] font-bold text-[#11140F]/75 dark:text-white/80">
            Body Shape
          </span>
          <span className="text-[10.5px] font-mono text-[#11140F]/45 dark:text-white/45">
            {QR_BODY_SHAPES.find((b) => b.id === value.bodyShape)?.label}
          </span>
        </div>
        <div className={gridClass}>
          {bodyPreviews.map((opt) => {
            const active = value.bodyShape === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                title={opt.label}
                aria-label={`Body Shape: ${opt.label}`}
                aria-pressed={active}
                onClick={() => setBodyShape(opt.id)}
                className={`${tileSizeClass} rounded-xl bg-white border transition-all flex items-center justify-center cursor-pointer shadow-2xs hover:scale-[1.04] active:scale-[0.97] ${
                  active
                    ? 'border-[#0284C7] ring-2 ring-[#0284C7]/70 shadow-sm'
                    : 'border-[#11140F]/12 hover:border-[#11140F]/35'
                }`}
              >
                <svg viewBox="-0.3 -0.3 6.6 6.6" className="w-full h-full">
                  <path d={opt.d} fill="#11140F" />
                </svg>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Eye Frame Shape */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11.5px] font-bold text-[#11140F]/75 dark:text-white/80">
            Eye Frame Shape
          </span>
          <span className="text-[10.5px] font-mono text-[#11140F]/45 dark:text-white/45">
            {QR_EYE_FRAME_SHAPES.find((f) => f.id === value.eyeFrameShape)?.label}
          </span>
        </div>
        <div className={gridClass}>
          {eyeFramePreviews.map((opt) => {
            const active = value.eyeFrameShape === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                title={opt.label}
                aria-label={`Eye Frame Shape: ${opt.label}`}
                aria-pressed={active}
                onClick={() => setEyeFrameShape(opt.id)}
                className={`${tileSizeClass} rounded-xl bg-white border transition-all flex items-center justify-center cursor-pointer shadow-2xs hover:scale-[1.04] active:scale-[0.97] ${
                  active
                    ? 'border-[#0284C7] ring-2 ring-[#0284C7]/70 shadow-sm'
                    : 'border-[#11140F]/12 hover:border-[#11140F]/35'
                }`}
              >
                <svg viewBox="-0.6 -0.6 8.2 8.2" className="w-full h-full">
                  <path d={opt.d} fill="#11140F" fillRule="evenodd" />
                </svg>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Eye Ball Shape */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11.5px] font-bold text-[#11140F]/75 dark:text-white/80">
            Eye Ball Shape
          </span>
          <span className="text-[10.5px] font-mono text-[#11140F]/45 dark:text-white/45">
            {QR_EYE_BALL_SHAPES.find((e) => e.id === value.eyeBallShape)?.label}
          </span>
        </div>
        <div className={gridClass}>
          {eyeBallPreviews.map((opt) => {
            const active = value.eyeBallShape === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                title={opt.label}
                aria-label={`Eye Ball Shape: ${opt.label}`}
                aria-pressed={active}
                onClick={() => setEyeBallShape(opt.id)}
                className={`${tileSizeClass} rounded-xl bg-white border transition-all flex items-center justify-center cursor-pointer shadow-2xs hover:scale-[1.04] active:scale-[0.97] ${
                  active
                    ? 'border-[#0284C7] ring-2 ring-[#0284C7]/70 shadow-sm'
                    : 'border-[#11140F]/12 hover:border-[#11140F]/35'
                }`}
              >
                <svg viewBox="-0.45 -0.45 3.9 3.9" className="w-full h-full">
                  <path d={opt.d} fill="#11140F" fillRule="evenodd" />
                </svg>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
