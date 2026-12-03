'use client';

import React, { forwardRef, useId, useMemo } from 'react';
import { generateQrPaths, QrCenterImageCrop, QrShapeConfig } from '@/lib/qr/qrShapeEngine';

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
    id,
    className,
    style,
  },
  ref
) {
  const gradId = useId().replace(/:/g, '');
  const clipId = `${gradId}-clip`;
  const hasGradient = Boolean(gradientColors && gradientColors.length >= 2);
  const crop = imageSettings?.crop || 'square';

  const excavateFraction = useMemo(() => {
    if (!imageSettings || !imageSettings.excavate || !size) return 0;
    return Math.min(0.32, Math.max(imageSettings.width, imageSettings.height) / size);
  }, [imageSettings, size]);

  const paths = useMemo(
    () =>
      generateQrPaths(value, {
        shape,
        errorCorrectionLevel: level,
        margin: includeMargin ? 2 : 0,
        excavateCenterFraction: excavateFraction,
      }),
    [value, shape, level, includeMargin, excavateFraction]
  );

  const primaryFill = hasGradient ? `url(#${gradId})` : fgColor;
  const frameFill = eyeFrameColor || primaryFill;
  const ballFill = eyeBallColor || primaryFill;

  const imgWScale = imageSettings && size ? (imageSettings.width / size) * paths.numModules : 0;
  const imgHScale = imageSettings && size ? (imageSettings.height / size) * paths.numModules : 0;
  const imgX = (paths.totalSize - imgWScale) / 2;
  const imgY = (paths.totalSize - imgHScale) / 2;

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
      aria-label="QR Code"
    >
      {(hasGradient || (imageSettings?.src && crop !== 'square')) && (
        <defs>
          {hasGradient && (
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={gradientColors![0]} />
              <stop offset="100%" stopColor={gradientColors![1]} />
            </linearGradient>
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
      {paths.bodyPath && <path d={paths.bodyPath} fill={primaryFill} />}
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
    </svg>
  );
});

export default StyledQrCode;
