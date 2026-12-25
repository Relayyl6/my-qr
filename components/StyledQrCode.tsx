'use client';

import React, { forwardRef, useEffect, useId, useMemo, useState } from 'react';
import { generateQrPaths, QrCenterImageCrop, QrShapeConfig } from '@/lib/qr/qrShapeEngine';
import { APP_URL } from '@/lib/config';

import type { QrBackdropArtConfig } from '@/components/QrCanvasArtPanel';

export interface StyledQrCodeProps {
  value: string;
  size?: number;
  level?: 'L' | 'M' | 'Q' | 'H';
  fgColor?: string;
  eyeFrameColor?: string;
  eyeBallColor?: string;
  gradientColors?: [string, string] | null;
  bgColor?: string;
  includeMargin?: boolean;
  shape?: Partial<QrShapeConfig>;
  imageSettings?: {
    src: string;
    width: number;
    height: number;
    excavate?: boolean;
    crop?: QrCenterImageCrop;
  };
  /** Optional hand-drawn background or full-array club logo painted across the entire QR matrix */
  backdropArt?: QrBackdropArtConfig | null;
  /** When true, never encodes the real payload — encodes /preview-required with a clear "PREVIEW" watermark across the code */
  isPreviewProtected?: boolean;
  id?: string;
  className?: string;
  style?: React.CSSProperties;
}

const StyledQrCode = forwardRef<SVGSVGElement, StyledQrCodeProps>(function StyledQrCode(
  {
    value,
    size = 180,
    level = 'H',
    fgColor = '#11140F',
    eyeFrameColor,
    eyeBallColor,
    gradientColors,
    bgColor = '#FFFFFF',
    includeMargin = false,
    shape,
    imageSettings,
    backdropArt,
    isPreviewProtected = false,
    id,
    className,
    style,
  },
  ref
) {
  const gradId = useId().replace(/:/g, '');
  const clipId = `${gradId}-clip`;
  const artPatternId = `${gradId}-artpat`;
  const [origin, setOrigin] = useState(APP_URL);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  const effectiveValue = isPreviewProtected ? `${origin}/preview-required` : value;
  const hasGradient = Boolean(gradientColors && gradientColors.length >= 2);
  const crop = imageSettings?.crop || 'square';

  const excavateFraction = useMemo(() => {
    if (!imageSettings || !imageSettings.excavate || !size) return 0;
    return Math.min(0.32, Math.max(imageSettings.width, imageSettings.height) / size);
  }, [imageSettings, size]);

  const paths = useMemo(
    () =>
      generateQrPaths(effectiveValue, {
        shape,
        errorCorrectionLevel: level,
        margin: includeMargin ? 2 : 0,
        excavateCenterFraction: excavateFraction,
      }),
    [effectiveValue, shape, level, includeMargin, excavateFraction]
  );

  const primaryFill = hasGradient ? `url(#${gradId})` : fgColor;
  const hasBackdropArt = Boolean(backdropArt?.src);
  const paintModulesWithArt = Boolean(
    hasBackdropArt && (backdropArt!.mode === 'modules' || backdropArt!.mode === 'blend')
  );
  const paintBgWithArt = Boolean(
    hasBackdropArt && (backdropArt!.mode === 'background' || backdropArt!.mode === 'blend')
  );
  const bodyFill = paintModulesWithArt ? `url(#${artPatternId})` : primaryFill;
  const frameFill =
    paintModulesWithArt && !backdropArt!.protectEyes
      ? `url(#${artPatternId})`
      : eyeFrameColor || primaryFill;
  const ballFill =
    paintModulesWithArt && !backdropArt!.protectEyes
      ? `url(#${artPatternId})`
      : eyeBallColor || primaryFill;

  const artScale = backdropArt ? Math.max(1, Math.min(2.2, backdropArt.scale)) : 1;
  const artW = paths.totalSize * artScale;
  const artH = paths.totalSize * artScale;
  const artX = (paths.totalSize - artW) / 2 + (backdropArt?.offsetX || 0) * paths.totalSize;
  const artY = (paths.totalSize - artH) / 2 + (backdropArt?.offsetY || 0) * paths.totalSize;

  const imgWScale = imageSettings && size ? (imageSettings.width / size) * paths.numModules : 0;
  const imgHScale = imageSettings && size ? (imageSettings.height / size) * paths.numModules : 0;
  const imgX = (paths.totalSize - imgWScale) / 2;
  const imgY = (paths.totalSize - imgHScale) / 2;

  const cx = paths.totalSize / 2;
  const cy = paths.totalSize / 2;

  return (
    <svg
      ref={ref}
      id={id}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox={`0 0 ${paths.totalSize} ${paths.totalSize}`}
      shapeRendering="geometricPrecision"
      className={className}
      style={style}
      role="img"
      aria-label={isPreviewProtected ? 'QR Code Preview' : 'QR Code'}
    >
      {(hasGradient || hasBackdropArt || (imageSettings?.src && crop !== 'square')) && (
        <defs>
          {hasGradient && (
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={gradientColors![0]} />
              <stop offset="100%" stopColor={gradientColors![1]} />
            </linearGradient>
          )}
          {paintModulesWithArt && backdropArt && (
            <pattern
              id={artPatternId}
              patternUnits="userSpaceOnUse"
              width={paths.totalSize}
              height={paths.totalSize}
            >
              {/* Solid dark ink base so even transparent areas of a drawing/crest keep crisp scannable dots */}
              <rect width={paths.totalSize} height={paths.totalSize} fill={fgColor || '#11140F'} />
              <image
                href={backdropArt.src}
                x={artX}
                y={artY}
                width={artW}
                height={artH}
                preserveAspectRatio="xMidYMid slice"
              />
              {backdropArt.contrastBoost && (
                <rect
                  width={paths.totalSize}
                  height={paths.totalSize}
                  fill="rgba(10, 14, 12, 0.24)"
                />
              )}
            </pattern>
          )}
          {imageSettings?.src && crop === 'circle' && imgWScale > 0 && (
            <clipPath id={clipId}>
              <circle
                cx={imgX + imgWScale / 2}
                cy={imgY + imgHScale / 2}
                r={Math.min(imgWScale, imgHScale) / 2}
              />
            </clipPath>
          )}
          {imageSettings?.src && crop === 'rounded' && imgWScale > 0 && (
            <clipPath id={clipId}>
              <rect
                x={imgX}
                y={imgY}
                width={imgWScale}
                height={imgHScale}
                rx={imgWScale * 0.16}
              />
            </clipPath>
          )}
        </defs>
      )}
      {bgColor && bgColor !== 'transparent' && bgColor !== '#00000000' && (
        <rect width={paths.totalSize} height={paths.totalSize} fill={bgColor} />
      )}
      {paintBgWithArt && backdropArt && (
        <g pointerEvents="none">
          <image
            href={backdropArt.src}
            x={artX}
            y={artY}
            width={artW}
            height={artH}
            opacity={backdropArt.opacity}
            preserveAspectRatio="xMidYMid slice"
          />
          {backdropArt.contrastBoost && (
            <rect
              width={paths.totalSize}
              height={paths.totalSize}
              fill="#FFFFFF"
              opacity={Math.min(0.45, Math.max(0.14, (backdropArt.opacity - 0.15) * 0.5))}
            />
          )}
        </g>
      )}
      {paths.bodyPath && <path d={paths.bodyPath} fill={bodyFill} />}
      {paths.eyeFramePath && <path d={paths.eyeFramePath} fill={frameFill} fillRule="evenodd" />}
      {paths.eyeBallPath && <path d={paths.eyeBallPath} fill={ballFill} fillRule="evenodd" />}
      {imageSettings?.src && imgWScale > 0 && imgHScale > 0 && (
        <image
          href={imageSettings.src}
          x={imgX}
          y={imgY}
          width={imgWScale}
          height={imgHScale}
          preserveAspectRatio="xMidYMid slice"
          clipPath={crop !== 'square' ? `url(#${clipId})` : undefined}
        />
      )}
      {isPreviewProtected && (
        <g transform={`rotate(-24 ${cx} ${cy})`} pointerEvents="none">
          <rect
            x={paths.totalSize * 0.14}
            y={cy - paths.totalSize * 0.1}
            width={paths.totalSize * 0.72}
            height={paths.totalSize * 0.2}
            rx={paths.totalSize * 0.04}
            fill="rgba(17, 20, 15, 0.72)"
          />
          <text
            x={cx}
            y={cy + paths.totalSize * 0.032}
            textAnchor="middle"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="800"
            fontSize={paths.totalSize * 0.105}
            letterSpacing={paths.totalSize * 0.012}
            fill="#FFFFFF"
          >
            PREVIEW
          </text>
        </g>
      )}
    </svg>
  );
});

export default StyledQrCode;
