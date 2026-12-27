'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Brush,
  Eraser,
  ImagePlus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Undo2,
  Grid,
} from 'lucide-react';
import { compressImageDataUrl } from '@/lib/qr/compressImage';

export type QrBackdropArtMode = 'background' | 'modules' | 'blend';

export interface QrBackdropArtConfig {
  src: string;
  sourceKind: 'draw' | 'upload';
  mode: QrBackdropArtMode;
  opacity: number; // 0.15..1
  scale: number; // 1..2.2
  offsetX: number; // -0.5..0.5
  offsetY: number; // -0.5..0.5
  protectEyes: boolean;
  contrastBoost: boolean;
}

const BRUSH_SWATCHES = [
  '#00E9A3',
  '#007A52',
  '#11140F',
  '#0284C7',
  '#E11D48',
  '#F59E0B',
  '#7C3AED',
  '#FFFFFF',
];

const CANVAS_SIZE = 320;

interface QrCanvasArtPanelProps {
  value: QrBackdropArtConfig | null;
  onChange: (next: QrBackdropArtConfig | null) => void;
}

export default function QrCanvasArtPanel({ value, onChange }: QrCanvasArtPanelProps) {
  const [tab, setTab] = useState<'draw' | 'upload'>(value?.sourceKind || 'draw');
  const [brushColor, setBrushColor] = useState('#007A52');
  const [brushSize, setBrushSize] = useState(14);
  const [isEraser, setIsEraser] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  const [uploadedSrc, setUploadedSrc] = useState<string>(value?.sourceKind === 'upload' ? value.src : '');
  const [drawnSrc, setDrawnSrc] = useState<string>(value?.sourceKind === 'draw' ? value.src : '');
  const [strokeHistory, setStrokeHistory] = useState<ImageData[]>([]);
  const [hasDrawing, setHasDrawing] = useState<boolean>(Boolean(value?.sourceKind === 'draw' && value.src));

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const emitConfig = (src: string, sourceKind: 'draw' | 'upload', overrides?: Partial<QrBackdropArtConfig>) => {
    if (!src) {
      onChange(null);
      return;
    }
    onChange({
      src,
      sourceKind,
      mode: overrides?.mode ?? value?.mode ?? (sourceKind === 'upload' ? 'blend' : 'background'),
      opacity: overrides?.opacity ?? value?.opacity ?? (sourceKind === 'upload' ? 0.34 : 0.48),
      scale: overrides?.scale ?? value?.scale ?? 1.0,
      offsetX: overrides?.offsetX ?? value?.offsetX ?? 0,
      offsetY: overrides?.offsetY ?? value?.offsetY ?? 0,
      protectEyes: overrides?.protectEyes ?? value?.protectEyes ?? true,
      contrastBoost: overrides?.contrastBoost ?? value?.contrastBoost ?? true,
    });
  };

  // Restore saved drawing if user switches back to Draw tab
  useEffect(() => {
    if (tab !== 'draw' || !canvasRef.current || !drawnSrc) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.drawImage(img, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
    };
    img.src = drawnSrc;
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE,
    };
  };

  const commitCanvasSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const uri = canvas.toDataURL('image/png');
    setDrawnSrc(uri);
    setHasDrawing(true);
    emitConfig(uri, 'draw');
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const pt = getCanvasPoint(e);
    if (!canvas || !ctx || !pt) return;

    // Save snapshot for Undo (keep up to 16 steps)
    try {
      const snap = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      setStrokeHistory((prev) => [...prev.slice(-15), snap]);
    } catch {
      // ignore
    }

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    lastPtRef.current = pt;

    ctx.save();
    ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
    ctx.fillStyle = brushColor;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const pt = getCanvasPoint(e);
    const prev = lastPtRef.current;
    if (!canvas || !ctx || !pt || !prev) return;

    ctx.save();
    ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    ctx.restore();

    lastPtRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPtRef.current = null;
    commitCanvasSnapshot();
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || strokeHistory.length === 0) return;
    const last = strokeHistory[strokeHistory.length - 1];
    ctx.putImageData(last, 0, 0);
    setStrokeHistory((prev) => prev.slice(0, -1));
    commitCanvasSnapshot();
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }
    setStrokeHistory([]);
    setDrawnSrc('');
    setHasDrawing(false);
    if (value?.sourceKind === 'draw') onChange(null);
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void compressImageDataUrl(reader.result, 480, 0.8).then((compact) => {
          setUploadedSrc(compact);
          setTab('upload');
          emitConfig(compact, 'upload', { mode: 'blend', opacity: 0.34 });
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleClearUpload = () => {
    setUploadedSrc('');
    if (value?.sourceKind === 'upload') onChange(null);
  };

  const handleSwitchTab = (nextTab: 'draw' | 'upload') => {
    setTab(nextTab);
    if (nextTab === 'draw' && drawnSrc) {
      emitConfig(drawnSrc, 'draw');
    } else if (nextTab === 'upload' && uploadedSrc) {
      emitConfig(uploadedSrc, 'upload');
    }
  };

  const activeConfig = value?.src ? value : null;

  return (
    <div className="space-y-3">
      {/* Source Mode Toggle: Draw BG vs Club Logo Full Array */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#11140F]/5 dark:bg-white/[0.06] text-[11.5px] font-semibold">
        <button
          type="button"
          onClick={() => handleSwitchTab('draw')}
          className={`py-1.5 px-2.5 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
            tab === 'draw'
              ? 'bg-white dark:bg-white/15 text-[#11140F] dark:text-white shadow-2xs'
              : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white'
          }`}
        >
          <Brush className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
          <span>Draw Background</span>
        </button>
        <button
          type="button"
          onClick={() => handleSwitchTab('upload')}
          className={`py-1.5 px-2.5 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
            tab === 'upload'
              ? 'bg-white dark:bg-white/15 text-[#11140F] dark:text-white shadow-2xs'
              : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white'
          }`}
        >
          <ImagePlus className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
          <span>Paint Club / Logo</span>
        </button>
      </div>

      {/* DRAW TAB */}
      {tab === 'draw' && (
        <div className="grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-3.5 items-start">
          {/* Interactive Drawing Pad */}
          <div className="relative mx-auto sm:mx-0 w-[190px] h-[190px] rounded-2xl overflow-hidden border border-[#11140F]/15 dark:border-white/15 bg-white shadow-inner touch-none">
            <canvas
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-full h-full block cursor-crosshair"
            />
            {showGuides && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
              >
                {/* Faint QR finder-eye positioning guides */}
                <span className="absolute top-[6%] left-[6%] w-[24%] h-[24%] rounded-md border border-dashed border-[#007A52]/40" />
                <span className="absolute top-[6%] right-[6%] w-[24%] h-[24%] rounded-md border border-dashed border-[#007A52]/40" />
                <span className="absolute bottom-[6%] left-[6%] w-[24%] h-[24%] rounded-md border border-dashed border-[#007A52]/40" />
              </div>
            )}
            {!hasDrawing && (
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-medium text-[#11140F]/35 px-4 text-center select-none">
                Sketch your background pattern here
              </span>
            )}
          </div>

          {/* Brush Controls */}
          <div className="space-y-3 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              {BRUSH_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  title={hex}
                  onClick={() => {
                    setBrushColor(hex);
                    setIsEraser(false);
                  }}
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform hover:scale-110 ${
                    !isEraser && brushColor.toUpperCase() === hex.toUpperCase()
                      ? 'border-[#00E9A3] scale-110 ring-2 ring-[#00E9A3]/40'
                      : 'border-black/15 dark:border-white/25'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <label className="inline-flex items-center px-1.5 py-0.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.05] cursor-pointer" title="Custom brush color">
                <input
                  type="color"
                  value={brushColor}
                  onChange={(e) => {
                    setBrushColor(e.target.value);
                    setIsEraser(false);
                  }}
                  className="w-4 h-4 rounded border-0 p-0 bg-transparent cursor-pointer"
                />
              </label>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#11140F]/65 dark:text-white/65 font-medium">Brush Size</span>
                <span className="font-mono text-[#11140F]/55 dark:text-white/55">{brushSize}px</span>
              </div>
              <input
                type="range"
                min={3}
                max={42}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-full accent-[#007A52] dark:accent-[#00E9A3] cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setIsEraser((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer border transition-colors ${
                  isEraser
                    ? 'bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C] border-transparent'
                    : 'bg-white dark:bg-white/[0.06] border-[#11140F]/12 dark:border-white/12 text-[#11140F]/75 dark:text-white/75'
                }`}
              >
                <Eraser className="w-3 h-3" />
                <span>Eraser</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGuides((g) => !g)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer border transition-colors ${
                  showGuides
                    ? 'border-[#007A52]/40 dark:border-[#00E9A3]/40 bg-[#00E9A3]/12 text-[#007A52] dark:text-[#00E9A3]'
                    : 'bg-white dark:bg-white/[0.06] border-[#11140F]/12 dark:border-white/12 text-[#11140F]/65 dark:text-white/65'
                }`}
              >
                <Grid className="w-3 h-3" />
                <span>Guides</span>
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={strokeHistory.length === 0}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer border border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-white/[0.06] text-[#11140F]/75 dark:text-white/75 disabled:opacity-35"
              >
                <Undo2 className="w-3 h-3" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                onClick={handleClearCanvas}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer border border-red-500/20 bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-300"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UPLOAD FULL-ARRAY CLUB LOGO TAB */}
      {tab === 'upload' && (
        <div className="space-y-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadImage}
            className="hidden"
          />
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl border border-dashed border-[#007A52]/50 dark:border-[#00E9A3]/50 bg-[#00E9A3]/10 hover:bg-[#00E9A3]/18 text-[#007A52] dark:text-[#00E9A3] text-[12px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <ImagePlus className="w-4 h-4" />
              <span>{uploadedSrc ? 'Swap Club Logo / Artwork' : 'Upload Club Logo or Artwork'}</span>
            </button>
            {uploadedSrc && (
              <>
                <div className="w-10 h-10 rounded-lg overflow-hidden border border-[#11140F]/15 dark:border-white/20 bg-white shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={uploadedSrc} alt="Uploaded full-array logo" className="w-full h-full object-cover" />
                </div>
                <button
                  type="button"
                  onClick={handleClearUpload}
                  className="p-2 rounded-xl bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-300 hover:bg-red-100 cursor-pointer"
                  title="Remove full-array logo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
          <p className="text-[11px] text-[#11140F]/55 dark:text-white/55">
            Paints your club crest, flag, or artwork across the entire QR code matrix — choose <strong>Full Array</strong>, <strong>Paint Dots</strong>, or <strong>Background</strong> below.
          </p>
        </div>
      )}

      {/* SHARED PAINT & MAPPING CONTROLS (shown once artwork/logo exists) */}
      {activeConfig && (
        <div className="pt-3 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#11140F]/65 dark:text-white/65">
              Paint Placement
            </span>
            <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-[#11140F]/5 dark:bg-white/[0.06] text-[10.5px] font-semibold">
              {(
                [
                  { id: 'background', label: 'Background' },
                  { id: 'blend', label: 'Full Array' },
                  { id: 'modules', label: 'Paint Dots' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => emitConfig(activeConfig.src, activeConfig.sourceKind, { mode: m.id })}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                    activeConfig.mode === m.id
                      ? 'bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C]'
                      : 'text-[#11140F]/65 dark:text-white/65 hover:text-[#11140F] dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-[11px]">
            <label className="space-y-1">
              <div className="flex justify-between">
                <span className="text-[#11140F]/65 dark:text-white/65 font-medium">Art Opacity</span>
                <span className="font-mono text-[#11140F]/55 dark:text-white/55">
                  {Math.round(activeConfig.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={100}
                value={Math.round(activeConfig.opacity * 100)}
                onChange={(e) =>
                  emitConfig(activeConfig.src, activeConfig.sourceKind, {
                    opacity: Number(e.target.value) / 100,
                  })
                }
                className="w-full accent-[#007A52] dark:accent-[#00E9A3] cursor-pointer"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between">
                <span className="text-[#11140F]/65 dark:text-white/65 font-medium">Logo Zoom</span>
                <span className="font-mono text-[#11140F]/55 dark:text-white/55">
                  {Math.round(activeConfig.scale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={100}
                max={220}
                value={Math.round(activeConfig.scale * 100)}
                onChange={(e) =>
                  emitConfig(activeConfig.src, activeConfig.sourceKind, {
                    scale: Number(e.target.value) / 100,
                  })
                }
                className="w-full accent-[#007A52] dark:accent-[#00E9A3] cursor-pointer"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between">
                <span className="text-[#11140F]/65 dark:text-white/65 font-medium">Pan X</span>
                <span className="font-mono text-[#11140F]/55 dark:text-white/55">
                  {Math.round(activeConfig.offsetX * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={-50}
                max={50}
                value={Math.round(activeConfig.offsetX * 100)}
                onChange={(e) =>
                  emitConfig(activeConfig.src, activeConfig.sourceKind, {
                    offsetX: Number(e.target.value) / 100,
                  })
                }
                className="w-full accent-[#007A52] dark:accent-[#00E9A3] cursor-pointer"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between">
                <span className="text-[#11140F]/65 dark:text-white/65 font-medium">Pan Y</span>
                <span className="font-mono text-[#11140F]/55 dark:text-white/55">
                  {Math.round(activeConfig.offsetY * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={-50}
                max={50}
                value={Math.round(activeConfig.offsetY * 100)}
                onChange={(e) =>
                  emitConfig(activeConfig.src, activeConfig.sourceKind, {
                    offsetY: Number(e.target.value) / 100,
                  })
                }
                className="w-full accent-[#007A52] dark:accent-[#00E9A3] cursor-pointer"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
            <div className="flex items-center gap-3 flex-wrap">
              <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-[#11140F]/75 dark:text-white/75">
                <input
                  type="checkbox"
                  checked={activeConfig.protectEyes}
                  onChange={(e) =>
                    emitConfig(activeConfig.src, activeConfig.sourceKind, {
                      protectEyes: e.target.checked,
                    })
                  }
                  className="w-3.5 h-3.5 rounded accent-[#007A52] dark:accent-[#00E9A3]"
                />
                <ShieldCheck className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
                <span>Protect Finder Eyes</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-[#11140F]/75 dark:text-white/75">
                <input
                  type="checkbox"
                  checked={activeConfig.contrastBoost}
                  onChange={(e) =>
                    emitConfig(activeConfig.src, activeConfig.sourceKind, {
                      contrastBoost: e.target.checked,
                    })
                  }
                  className="w-3.5 h-3.5 rounded accent-[#007A52] dark:accent-[#00E9A3]"
                />
                <span>Contrast Boost</span>
              </label>
            </div>

            <button
              type="button"
              onClick={() =>
                emitConfig(activeConfig.src, activeConfig.sourceKind, {
                  scale: 1,
                  offsetX: 0,
                  offsetY: 0,
                  opacity: activeConfig.sourceKind === 'upload' ? 0.34 : 0.48,
                })
              }
              className="inline-flex items-center gap-1 font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset framing</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
