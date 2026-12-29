import QRCode from 'qrcode';

export type QrBodyShape =
  | 'square'
  | 'mosaic'
  | 'micro-dots'
  | 'dots'
  | 'horizontal-bars'
  | 'vertical-bars'
  | 'classy'
  | 'classy-rounded'
  | 'extra-rounded'
  | 'fluid-wave'
  | 'diamond'
  | 'star'
  | 'shield-dot'
  | 'diagonal-cut'
  | 'cross'
  | 'rounded-square'
  | 'confetti-mix'
  | 'ribbon-diag'
  | 'petal'
  | 'hex'
  | 'notch-square'
  | 'pill-grid';

export type QrEyeFrameShape =
  | 'square'
  | 'single-rounded'
  | 'leaf'
  | 'three-rounded'
  | 'dotted'
  | 'bubble'
  | 'beveled'
  | 'serrated'
  | 'scalloped'
  | 'mosaic-frame'
  | 'cog-frame'
  | 'circle'
  | 'rounded'
  | 'tilted'
  | 'blocky';

export type QrEyeBallShape =
  | 'square'
  | 'single-rounded'
  | 'leaf'
  | 'three-rounded'
  | 'dots-grid'
  | 'beveled'
  | 'serrated'
  | 'distressed'
  | 'clover'
  | 'bubble'
  | 'vertical-bars'
  | 'horizontal-bars'
  | 'circle'
  | 'rounded'
  | 'tilted'
  | 'octagon'
  | 'concave-star'
  | 'gear-burst';

export interface QrShapeConfig {
  bodyShape: QrBodyShape;
  eyeFrameShape: QrEyeFrameShape;
  eyeBallShape: QrEyeBallShape;
}

export const DEFAULT_QR_SHAPE_CONFIG: QrShapeConfig = {
  bodyShape: 'square',
  eyeFrameShape: 'square',
  eyeBallShape: 'square',
};

export interface ShapeOption<T extends string> {
  id: T;
  label: string;
}

export const QR_BODY_SHAPES: ShapeOption<QrBodyShape>[] = [
  { id: 'square', label: 'Classic Square' },
  { id: 'mosaic', label: 'Mosaic Tiles' },
  { id: 'micro-dots', label: 'Micro Dots' },
  { id: 'dots', label: 'Circle Dots' },
  { id: 'horizontal-bars', label: 'Horizontal Bars' },
  { id: 'vertical-bars', label: 'Vertical Bars' },
  { id: 'classy', label: 'Classy Leaf' },
  { id: 'classy-rounded', label: 'Liquid Fluid' },
  { id: 'extra-rounded', label: 'Soft Pill' },
  { id: 'fluid-wave', label: 'Organic Wave' },
  { id: 'rounded-square', label: 'Soft Square' },
  { id: 'diagonal-cut', label: 'Chamfered' },
  { id: 'shield-dot', label: 'Drop Badge' },
  { id: 'notch-square', label: 'Notched Block' },
  { id: 'confetti-mix', label: 'Mosaic Mix' },
  { id: 'ribbon-diag', label: 'Diagonal Flow' },
  { id: 'petal', label: 'Alternating Petal' },
  { id: 'pill-grid', label: 'Capsule Grid' },
  { id: 'hex', label: 'Hexagon' },
  { id: 'cross', label: 'Plus Matrix' },
  { id: 'star', label: 'Sparkle Stars' },
  { id: 'diamond', label: 'Diamonds' },
];

export const QR_EYE_FRAME_SHAPES: ShapeOption<QrEyeFrameShape>[] = [
  { id: 'square', label: 'Square' },
  { id: 'single-rounded', label: 'Single Curve' },
  { id: 'leaf', label: 'Diagonal Leaf' },
  { id: 'three-rounded', label: 'Triple Curve' },
  { id: 'dotted', label: 'Dotted Frame' },
  { id: 'bubble', label: 'Bubble Frame' },
  { id: 'beveled', label: 'Octa Bevel' },
  { id: 'serrated', label: 'Stamp Sawtooth' },
  { id: 'scalloped', label: 'Soft Scallop' },
  { id: 'mosaic-frame', label: 'Pixel Stepped' },
  { id: 'cog-frame', label: 'Pearl Cog' },
  { id: 'circle', label: 'Circular Ring' },
  { id: 'rounded', label: 'Squircle' },
  { id: 'tilted', label: 'Tilted Frame' },
  { id: 'blocky', label: 'Segmented' },
];

export const QR_EYE_BALL_SHAPES: ShapeOption<QrEyeBallShape>[] = [
  { id: 'square', label: 'Square' },
  { id: 'single-rounded', label: 'Single Curve' },
  { id: 'leaf', label: 'Diagonal Leaf' },
  { id: 'three-rounded', label: 'Triple Curve' },
  { id: 'dots-grid', label: '9-Dot Matrix' },
  { id: 'beveled', label: 'Notched Bevel' },
  { id: 'serrated', label: 'Stamp Sawtooth' },
  { id: 'distressed', label: 'Rough Edge' },
  { id: 'clover', label: '4-Leaf Clover' },
  { id: 'bubble', label: 'Speech Drop' },
  { id: 'vertical-bars', label: '3 Vertical Bars' },
  { id: 'horizontal-bars', label: '3 Horizontal Bars' },
  { id: 'circle', label: 'Circle' },
  { id: 'rounded', label: 'Squircle' },
  { id: 'tilted', label: 'Tilted Block' },
  { id: 'octagon', label: 'Octagon' },
  { id: 'concave-star', label: '4-Point Star' },
  { id: 'gear-burst', label: 'Gear Burst' },
];

function fmt(n: number): string {
  return Number(n.toFixed(3)).toString();
}

function rectPath(x: number, y: number, w: number, h: number): string {
  return `M${fmt(x)} ${fmt(y)}h${fmt(w)}v${fmt(h)}h${fmt(-w)}Z`;
}

function circlePath(cx: number, cy: number, r: number): string {
  return `M${fmt(cx + r)} ${fmt(cy)}A${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(cx - r)} ${fmt(cy)}A${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(cx + r)} ${fmt(cy)}Z`;
}

function roundedRectCorners(
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number
): string {
  const rtl = Math.min(tl, w / 2, h / 2);
  const rtr = Math.min(tr, w / 2, h / 2);
  const rbr = Math.min(br, w / 2, h / 2);
  const rbl = Math.min(bl, w / 2, h / 2);

  let d = `M${fmt(x + rtl)} ${fmt(y)}`;
  d += `L${fmt(x + w - rtr)} ${fmt(y)}`;
  if (rtr > 0) d += `Q${fmt(x + w)} ${fmt(y)} ${fmt(x + w)} ${fmt(y + rtr)}`;
  d += `L${fmt(x + w)} ${fmt(y + h - rbr)}`;
  if (rbr > 0) d += `Q${fmt(x + w)} ${fmt(y + h)} ${fmt(x + w - rbr)} ${fmt(y + h)}`;
  d += `L${fmt(x + rbl)} ${fmt(y + h)}`;
  if (rbl > 0) d += `Q${fmt(x)} ${fmt(y + h)} ${fmt(x)} ${fmt(y + h - rbl)}`;
  d += `L${fmt(x)} ${fmt(y + rtl)}`;
  if (rtl > 0) d += `Q${fmt(x)} ${fmt(y)} ${fmt(x + rtl)} ${fmt(y)}`;
  d += 'Z';
  return d;
}

function arcRoundedRect(
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number
): string {
  const rtl = Math.min(tl, w / 2, h / 2);
  const rtr = Math.min(tr, w / 2, h / 2);
  const rbr = Math.min(br, w / 2, h / 2);
  const rbl = Math.min(bl, w / 2, h / 2);

  let d = `M${fmt(x + rtl)} ${fmt(y)}`;
  d += `L${fmt(x + w - rtr)} ${fmt(y)}`;
  if (rtr > 0) d += `A${fmt(rtr)} ${fmt(rtr)} 0 0 1 ${fmt(x + w)} ${fmt(y + rtr)}`;
  d += `L${fmt(x + w)} ${fmt(y + h - rbr)}`;
  if (rbr > 0) d += `A${fmt(rbr)} ${fmt(rbr)} 0 0 1 ${fmt(x + w - rbr)} ${fmt(y + h)}`;
  d += `L${fmt(x + rbl)} ${fmt(y + h)}`;
  if (rbl > 0) d += `A${fmt(rbl)} ${fmt(rbl)} 0 0 1 ${fmt(x)} ${fmt(y + h - rbl)}`;
  d += `L${fmt(x)} ${fmt(y + rtl)}`;
  if (rtl > 0) d += `A${fmt(rtl)} ${fmt(rtl)} 0 0 1 ${fmt(x + rtl)} ${fmt(y)}`;
  d += 'Z';
  return d;
}

function chamferedRect(x: number, y: number, w: number, h: number, c: number): string {
  const cut = Math.min(c, w / 2, h / 2);
  return (
    `M${fmt(x + cut)} ${fmt(y)}` +
    `L${fmt(x + w - cut)} ${fmt(y)}` +
    `L${fmt(x + w)} ${fmt(y + cut)}` +
    `L${fmt(x + w)} ${fmt(y + h - cut)}` +
    `L${fmt(x + w - cut)} ${fmt(y + h)}` +
    `L${fmt(x + cut)} ${fmt(y + h)}` +
    `L${fmt(x)} ${fmt(y + h - cut)}` +
    `L${fmt(x)} ${fmt(y + cut)}Z`
  );
}

function polygonPoints(pts: [number, number][]): string {
  if (!pts.length) return '';
  return (
    `M${fmt(pts[0][0])} ${fmt(pts[0][1])}` +
    pts
      .slice(1)
      .map(([px, py]) => `L${fmt(px)} ${fmt(py)}`)
      .join('') +
    'Z'
  );
}

/**
 * Generates an SVG path for a single 7x7 Eye Frame placed at top-left (ox, oy).
 * Uses evenodd outer+inner contours for crisp stroke-free scaling at any DPI.
 */
export function buildSingleEyeFramePath(shape: QrEyeFrameShape, ox: number, oy: number): string {
  const S = 7;
  const I = 5;
  const ix = ox + 1;
  const iy = oy + 1;

  switch (shape) {
    case 'square':
      return rectPath(ox, oy, S, S) + rectPath(ix, iy, I, I);

    case 'single-rounded':
      return arcRoundedRect(ox, oy, S, S, 2.2, 0, 0, 0) + arcRoundedRect(ix, iy, I, I, 1.35, 0, 0, 0);

    case 'leaf':
      return arcRoundedRect(ox, oy, S, S, 2.3, 0, 2.3, 0) + arcRoundedRect(ix, iy, I, I, 1.4, 0, 1.4, 0);

    case 'three-rounded':
      return arcRoundedRect(ox, oy, S, S, 2.1, 2.1, 0, 2.1) + arcRoundedRect(ix, iy, I, I, 1.3, 1.3, 0, 1.3);

    case 'rounded':
      return arcRoundedRect(ox, oy, S, S, 2.1, 2.1, 2.1, 2.1) + arcRoundedRect(ix, iy, I, I, 1.35, 1.35, 1.35, 1.35);

    case 'circle': {
      const cx = ox + 3.5;
      const cy = oy + 3.5;
      return circlePath(cx, cy, 3.5) + circlePath(cx, cy, 2.5);
    }

    case 'dotted': {
      let d = '';
      // 7x7 perimeter ring of dots (24 modules around the border)
      for (let i = 0; i < 7; i++) {
        d += circlePath(ox + i + 0.5, oy + 0.5, 0.44);
        d += circlePath(ox + i + 0.5, oy + 6.5, 0.44);
      }
      for (let j = 1; j < 6; j++) {
        d += circlePath(ox + 0.5, oy + j + 0.5, 0.44);
        d += circlePath(ox + 6.5, oy + j + 0.5, 0.44);
      }
      return d;
    }

    case 'bubble':
      return (
        arcRoundedRect(ox, oy, S, S, 2.5, 2.5, 2.5, 0.4) +
        arcRoundedRect(ix, iy, I, I, 1.6, 1.6, 1.6, 0.25)
      );

    case 'beveled':
      return chamferedRect(ox, oy, S, S, 1.45) + chamferedRect(ix, iy, I, I, 0.95);

    case 'serrated': {
      // Sawtooth stamp perimeter
      const outer: [number, number][] = [];
      const teeth = 7;
      const step = S / teeth;
      for (let i = 0; i < teeth; i++) {
        outer.push([ox + i * step, oy + 0.22]);
        outer.push([ox + (i + 0.5) * step, oy - 0.1]);
      }
      for (let i = 0; i < teeth; i++) {
        outer.push([ox + S - 0.22, oy + i * step]);
        outer.push([ox + S + 0.1, oy + (i + 0.5) * step]);
      }
      for (let i = teeth; i > 0; i--) {
        outer.push([ox + i * step, oy + S - 0.22]);
        outer.push([ox + (i - 0.5) * step, oy + S + 0.1]);
      }
      for (let i = teeth; i > 0; i--) {
        outer.push([ox + 0.22, oy + i * step]);
        outer.push([ox - 0.1, oy + (i - 0.5) * step]);
      }
      return polygonPoints(outer) + rectPath(ix, iy, I, I);
    }

    case 'scalloped': {
      let d = '';
      // Outer scalloped border via merged rounded frame + bumps + inner cutout
      d += arcRoundedRect(ox + 0.12, oy + 0.12, S - 0.24, S - 0.24, 1.1, 1.1, 1.1, 1.1);
      for (let i = 0; i < 6; i++) {
        const p = 0.75 + i * 1.1;
        d += circlePath(ox + p, oy + 0.35, 0.42);
        d += circlePath(ox + p, oy + 6.65, 0.42);
        d += circlePath(ox + 0.35, oy + p, 0.42);
        d += circlePath(ox + 6.65, oy + p, 0.42);
      }
      // Note: inner hole needs separate evenodd — wait: overlapping circles with evenodd can invert!
      // Instead, build a single clean non-overlapping closed path with quadratic scallops + inner rect hole.
      const bumps = 6;
      const bStep = S / bumps;
      let sc = `M${fmt(ox)} ${fmt(oy + 0.4)}`;
      for (let i = 0; i < bumps; i++) {
        sc += `Q${fmt(ox + (i + 0.5) * bStep)} ${fmt(oy - 0.28)} ${fmt(ox + (i + 1) * bStep)} ${fmt(oy + 0.15)}`;
      }
      for (let i = 0; i < bumps; i++) {
        sc += `Q${fmt(ox + S + 0.28)} ${fmt(oy + (i + 0.5) * bStep)} ${fmt(ox + S - 0.15)} ${fmt(oy + (i + 1) * bStep)}`;
      }
      for (let i = bumps; i > 0; i--) {
        sc += `Q${fmt(ox + (i - 0.5) * bStep)} ${fmt(oy + S + 0.28)} ${fmt(ox + (i - 1) * bStep)} ${fmt(oy + S - 0.15)}`;
      }
      for (let i = bumps; i > 0; i--) {
        sc += `Q${fmt(ox - 0.28)} ${fmt(oy + (i - 0.5) * bStep)} ${fmt(ox + 0.15)} ${fmt(oy + (i - 1) * bStep)}`;
      }
      sc += 'Z';
      return sc + arcRoundedRect(ix, iy, I, I, 0.75, 0.75, 0.75, 0.75);
    }

    case 'mosaic-frame': {
      // Pixel-stepped / notched frame
      const outer = polygonPoints([
        [ox + 1, oy],
        [ox + 6, oy],
        [ox + 6, oy + 1],
        [ox + 7, oy + 1],
        [ox + 7, oy + 6],
        [ox + 6, oy + 6],
        [ox + 6, oy + 7],
        [ox + 1, oy + 7],
        [ox + 1, oy + 6],
        [ox, oy + 6],
        [ox, oy + 1],
        [ox + 1, oy + 1],
      ]);
      const inner = chamferedRect(ix, iy, I, I, 0.7);
      return outer + inner;
    }

    case 'cog-frame': {
      const teeth = 8;
      const step = S / teeth;
      const pts: [number, number][] = [];
      for (let i = 0; i < teeth; i++) {
        pts.push([ox + i * step + 0.15, oy + 0.15]);
        pts.push([ox + (i + 0.35) * step, oy - 0.12]);
        pts.push([ox + (i + 0.65) * step, oy - 0.12]);
        pts.push([ox + (i + 0.85) * step, oy + 0.15]);
      }
      for (let i = 0; i < teeth; i++) {
        pts.push([ox + S - 0.15, oy + i * step + 0.15]);
        pts.push([ox + S + 0.12, oy + (i + 0.35) * step]);
        pts.push([ox + S + 0.12, oy + (i + 0.65) * step]);
        pts.push([ox + S - 0.15, oy + (i + 0.85) * step]);
      }
      for (let i = teeth; i > 0; i--) {
        pts.push([ox + i * step - 0.15, oy + S - 0.15]);
        pts.push([ox + (i - 0.35) * step, oy + S + 0.12]);
        pts.push([ox + (i - 0.65) * step, oy + S + 0.12]);
        pts.push([ox + (i - 0.85) * step, oy + S - 0.15]);
      }
      for (let i = teeth; i > 0; i--) {
        pts.push([ox + 0.15, oy + i * step - 0.15]);
        pts.push([ox - 0.12, oy + (i - 0.35) * step]);
        pts.push([ox - 0.12, oy + (i - 0.65) * step]);
        pts.push([ox + 0.15, oy + (i - 0.85) * step]);
      }
      return polygonPoints(pts) + arcRoundedRect(ix, iy, I, I, 0.9, 0.9, 0.9, 0.9);
    }

    case 'tilted': {
      const outer = polygonPoints([
        [ox + 0.35, oy],
        [ox + S, oy + 0.45],
        [ox + S - 0.35, oy + S],
        [ox, oy + S - 0.45],
      ]);
      const inner = polygonPoints([
        [ix + 0.25, iy + 0.05],
        [ix + I - 0.05, iy + 0.35],
        [ix + I - 0.25, iy + I - 0.05],
        [ix + 0.05, iy + I - 0.35],
      ]);
      return outer + inner;
    }

    case 'blocky': {
      // Segmented 1x1 rounded square tiles around 7x7 frame
      let d = '';
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          if (r === 0 || r === 6 || c === 0 || c === 6) {
            d += roundedRectCorners(ox + c + 0.06, oy + r + 0.06, 0.88, 0.88, 0.22, 0.22, 0.22, 0.22);
          }
        }
      }
      return d;
    }
  }
}

/**
 * Generates an SVG path for a single 3x3 Eye Ball placed at top-left (ox, oy).
 */
export function buildSingleEyeBallPath(shape: QrEyeBallShape, ox: number, oy: number): string {
  const S = 3;
  const cx = ox + 1.5;
  const cy = oy + 1.5;

  switch (shape) {
    case 'square':
      return rectPath(ox, oy, S, S);

    case 'single-rounded':
      return arcRoundedRect(ox, oy, S, S, 1.15, 0, 0, 0);

    case 'leaf':
      return arcRoundedRect(ox, oy, S, S, 1.25, 0, 1.25, 0);

    case 'three-rounded':
      return arcRoundedRect(ox, oy, S, S, 1.05, 1.05, 0, 1.05);

    case 'dots-grid': {
      let d = '';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          d += circlePath(ox + c + 0.5, oy + r + 0.5, 0.44);
        }
      }
      return d;
    }

    case 'beveled':
      return polygonPoints([
        [ox + 0.75, oy],
        [ox + S, oy],
        [ox + S, oy + S - 0.75],
        [ox + S - 0.75, oy + S],
        [ox, oy + S],
        [ox, oy + 0.75],
      ]);

    case 'serrated': {
      const teeth = 5;
      const step = S / teeth;
      const pts: [number, number][] = [];
      for (let i = 0; i < teeth; i++) {
        pts.push([ox + i * step, oy + 0.14]);
        pts.push([ox + (i + 0.5) * step, oy - 0.08]);
      }
      for (let i = 0; i < teeth; i++) {
        pts.push([ox + S - 0.14, oy + i * step]);
        pts.push([ox + S + 0.08, oy + (i + 0.5) * step]);
      }
      for (let i = teeth; i > 0; i--) {
        pts.push([ox + i * step, oy + S - 0.14]);
        pts.push([ox + (i - 0.5) * step, oy + S + 0.08]);
      }
      for (let i = teeth; i > 0; i--) {
        pts.push([ox + 0.14, oy + i * step]);
        pts.push([ox - 0.08, oy + (i - 0.5) * step]);
      }
      return polygonPoints(pts);
    }

    case 'distressed': {
      return polygonPoints([
        [ox + 0.15, oy + 0.1],
        [ox + 1.0, oy],
        [ox + 1.45, oy + 0.18],
        [ox + 2.2, oy],
        [ox + 2.9, oy + 0.18],
        [ox + 2.82, oy + 1.2],
        [ox + 3.0, oy + 1.8],
        [ox + 2.85, oy + 2.88],
        [ox + 2.0, oy + 3.0],
        [ox + 1.3, oy + 2.82],
        [ox + 0.25, oy + 2.95],
        [ox, oy + 2.1],
        [ox + 0.16, oy + 1.4],
        [ox + 0.04, oy + 0.6],
      ]);
    }

    case 'clover': {
      // 4-lobed clover block
      return (
        `M${fmt(cx)} ${fmt(oy + 0.28)}` +
        `Q${fmt(ox + 2.65)} ${fmt(oy - 0.15)} ${fmt(ox + 2.72)} ${fmt(oy + 0.95)}` +
        `Q${fmt(ox + 3.15)} ${fmt(cy)} ${fmt(ox + 2.72)} ${fmt(oy + 2.05)}` +
        `Q${fmt(ox + 2.65)} ${fmt(oy + 3.15)} ${fmt(cx)} ${fmt(oy + 2.72)}` +
        `Q${fmt(ox + 0.35)} ${fmt(oy + 3.15)} ${fmt(ox + 0.28)} ${fmt(oy + 2.05)}` +
        `Q${fmt(ox - 0.15)} ${fmt(cy)} ${fmt(ox + 0.28)} ${fmt(oy + 0.95)}` +
        `Q${fmt(ox + 0.35)} ${fmt(oy - 0.15)} ${fmt(cx)} ${fmt(oy + 0.28)}Z`
      );
    }

    case 'bubble':
      return arcRoundedRect(ox, oy, S, S, 1.35, 1.35, 1.35, 0.2);

    case 'vertical-bars':
      return (
        arcRoundedRect(ox + 0.06, oy, 0.84, S, 0.42, 0.42, 0.42, 0.42) +
        arcRoundedRect(ox + 1.08, oy, 0.84, S, 0.42, 0.42, 0.42, 0.42) +
        arcRoundedRect(ox + 2.1, oy, 0.84, S, 0.42, 0.42, 0.42, 0.42)
      );

    case 'horizontal-bars':
      return (
        arcRoundedRect(ox, oy + 0.06, S, 0.84, 0.42, 0.42, 0.42, 0.42) +
        arcRoundedRect(ox, oy + 1.08, S, 0.84, 0.42, 0.42, 0.42, 0.42) +
        arcRoundedRect(ox, oy + 2.1, S, 0.84, 0.42, 0.42, 0.42, 0.42)
      );

    case 'circle':
      return circlePath(cx, cy, 1.5);

    case 'rounded':
      return arcRoundedRect(ox, oy, S, S, 0.95, 0.95, 0.95, 0.95);

    case 'tilted':
      return polygonPoints([
        [ox + 0.25, oy + 0.05],
        [ox + S, oy + 0.35],
        [ox + S - 0.25, oy + S - 0.05],
        [ox, oy + S - 0.35],
      ]);

    case 'octagon':
      return chamferedRect(ox, oy, S, S, 0.95);

    case 'concave-star':
      return (
        `M${fmt(ox)} ${fmt(oy)}` +
        `Q${fmt(cx)} ${fmt(oy + 0.55)} ${fmt(ox + S)} ${fmt(oy)}` +
        `Q${fmt(ox + S - 0.55)} ${fmt(cy)} ${fmt(ox + S)} ${fmt(oy + S)}` +
        `Q${fmt(cx)} ${fmt(oy + S - 0.55)} ${fmt(ox)} ${fmt(oy + S)}` +
        `Q${fmt(ox + 0.55)} ${fmt(cy)} ${fmt(ox)} ${fmt(oy)}Z`
      );

    case 'gear-burst':
      return polygonPoints([
        [ox + 0.2, oy + 0.2],
        [ox + 1.15, oy + 0.2],
        [ox + 1.15, oy],
        [ox + 1.85, oy],
        [ox + 1.85, oy + 0.2],
        [ox + 2.8, oy + 0.2],
        [ox + 2.8, oy + 1.15],
        [ox + 3, oy + 1.15],
        [ox + 3, oy + 1.85],
        [ox + 2.8, oy + 1.85],
        [ox + 2.8, oy + 2.8],
        [ox + 1.85, oy + 2.8],
        [ox + 1.85, oy + 3],
        [ox + 1.15, oy + 3],
        [ox + 1.15, oy + 2.8],
        [ox + 0.2, oy + 2.8],
        [ox + 0.2, oy + 1.85],
        [ox, oy + 1.85],
        [ox, oy + 1.15],
        [ox + 0.2, oy + 1.15],
      ]);
  }
}

export type ModuleGridAccessor = {
  size: number;
  get: (r: number, c: number) => boolean;
};

/**
 * Generates an SVG path for all dark modules in a grid according to the chosen Body Shape.
 */
export function buildBodyPathFromGrid(
  grid: ModuleGridAccessor,
  shape: QrBodyShape,
  offsetX = 0,
  offsetY = 0
): string {
  const N = grid.size;
  const isDark = (r: number, c: number) => r >= 0 && c >= 0 && r < N && c < N && grid.get(r, c);

  let d = '';

  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (!isDark(r, c)) continue;
      const x = offsetX + c;
      const y = offsetY + r;

      const top = isDark(r - 1, c);
      const bottom = isDark(r + 1, c);
      const left = isDark(r, c - 1);
      const right = isDark(r, c + 1);

      switch (shape) {
        case 'square':
          d += rectPath(x, y, 1.02, 1.02);
          break;

        case 'mosaic': {
          const hash = (r * 7 + c * 13) % 5;
          if (hash === 0) {
            d += rectPath(x + 0.08, y + 0.08, 0.84, 0.84);
          } else if (hash === 1) {
            d += rectPath(x + 0.02, y + 0.02, 0.96, 0.96);
          } else if (hash === 2) {
            d += roundedRectCorners(x + 0.06, y + 0.06, 0.88, 0.88, 0.25, 0.25, 0.25, 0.25);
          } else if (hash === 3) {
            d += rectPath(x + 0.14, y + 0.14, 0.72, 0.72);
          } else {
            d += chamferedRect(x + 0.04, y + 0.04, 0.92, 0.92, 0.22);
          }
          break;
        }

        case 'micro-dots':
          d += circlePath(x + 0.5, y + 0.5, 0.31);
          break;

        case 'dots':
          d += circlePath(x + 0.5, y + 0.5, 0.43);
          break;

        case 'horizontal-bars': {
          const padY = 0.1;
          const rL = left ? 0 : 0.4;
          const rR = right ? 0 : 0.4;
          const x0 = left ? x - 0.02 : x + 0.04;
          const w = (right ? 1.04 : 0.96) - (left ? 0 : 0.04);
          d += roundedRectCorners(x0, y + padY, w, 1 - padY * 2, rL, rR, rR, rL);
          break;
        }

        case 'vertical-bars': {
          const padX = 0.1;
          const rT = top ? 0 : 0.4;
          const rB = bottom ? 0 : 0.4;
          const y0 = top ? y - 0.02 : y + 0.04;
          const h = (bottom ? 1.04 : 0.96) - (top ? 0 : 0.04);
          d += roundedRectCorners(x + padX, y0, 1 - padX * 2, h, rT, rT, rB, rB);
          break;
        }

        case 'classy': {
          const tl = !top && !left ? 0.46 : 0;
          const tr = !top && !right ? 0.18 : 0;
          const br = !bottom && !right ? 0.46 : 0;
          const bl = !bottom && !left ? 0.18 : 0;
          d += roundedRectCorners(x, y, 1.01, 1.01, tl, tr, br, bl);
          break;
        }

        case 'classy-rounded': {
          const tl = !top && !left ? 0.48 : 0;
          const tr = !top && !right ? 0.48 : 0;
          const br = !bottom && !right ? 0.48 : 0;
          const bl = !bottom && !left ? 0.48 : 0;
          d += arcRoundedRect(x, y, 1.02, 1.02, tl, tr, br, bl);
          break;
        }

        case 'extra-rounded':
          d += arcRoundedRect(x + 0.05, y + 0.05, 0.9, 0.9, 0.36, 0.36, 0.36, 0.36);
          break;

        case 'fluid-wave': {
          const tl = !top && !left ? 0.48 : 0.1;
          const br = !bottom && !right ? 0.48 : 0.1;
          d += arcRoundedRect(x + 0.02, y + 0.02, 0.96, 0.96, tl, 0.1, br, 0.1);
          break;
        }

        case 'rounded-square':
          d += arcRoundedRect(x + 0.06, y + 0.06, 0.88, 0.88, 0.22, 0.22, 0.22, 0.22);
          break;

        case 'diagonal-cut':
          d += polygonPoints([
            [x + 0.26, y + 0.04],
            [x + 0.96, y + 0.04],
            [x + 0.96, y + 0.74],
            [x + 0.74, y + 0.96],
            [x + 0.04, y + 0.96],
            [x + 0.04, y + 0.26],
          ]);
          break;

        case 'shield-dot':
          d += arcRoundedRect(x + 0.07, y + 0.06, 0.86, 0.88, 0.12, 0.12, 0.42, 0.42);
          break;

        case 'notch-square':
          d += polygonPoints([
            [x + 0.2, y + 0.04],
            [x + 0.8, y + 0.04],
            [x + 0.96, y + 0.2],
            [x + 0.96, y + 0.8],
            [x + 0.8, y + 0.96],
            [x + 0.2, y + 0.96],
            [x + 0.04, y + 0.8],
            [x + 0.04, y + 0.2],
          ]);
          break;

        case 'confetti-mix': {
          const parity = (r + c) % 3;
          if (parity === 0) {
            d += circlePath(x + 0.5, y + 0.5, 0.39);
          } else if (parity === 1) {
            d += arcRoundedRect(x + 0.08, y + 0.08, 0.84, 0.84, 0.24, 0.24, 0.24, 0.24);
          } else {
            d += polygonPoints([
              [x + 0.5, y + 0.06],
              [x + 0.94, y + 0.5],
              [x + 0.5, y + 0.94],
              [x + 0.06, y + 0.5],
            ]);
          }
          break;
        }

        case 'ribbon-diag':
          d += polygonPoints([
            [x + 0.18, y + 0.04],
            [x + 0.96, y + 0.22],
            [x + 0.82, y + 0.96],
            [x + 0.04, y + 0.78],
          ]);
          break;

        case 'petal': {
          const alt = (r + c) % 2 === 0;
          d += alt
            ? arcRoundedRect(x + 0.05, y + 0.05, 0.9, 0.9, 0.45, 0.06, 0.45, 0.06)
            : arcRoundedRect(x + 0.05, y + 0.05, 0.9, 0.9, 0.06, 0.45, 0.06, 0.45);
          break;
        }

        case 'pill-grid': {
          const horz = r % 2 === 0;
          d += horz
            ? arcRoundedRect(x + 0.04, y + 0.14, 0.92, 0.72, 0.36, 0.36, 0.36, 0.36)
            : arcRoundedRect(x + 0.14, y + 0.04, 0.72, 0.92, 0.36, 0.36, 0.36, 0.36);
          break;
        }

        case 'hex':
          d += polygonPoints([
            [x + 0.5, y + 0.04],
            [x + 0.94, y + 0.27],
            [x + 0.94, y + 0.73],
            [x + 0.5, y + 0.96],
            [x + 0.06, y + 0.73],
            [x + 0.06, y + 0.27],
          ]);
          break;

        case 'cross':
          d += polygonPoints([
            [x + 0.32, y + 0.06],
            [x + 0.68, y + 0.06],
            [x + 0.68, y + 0.32],
            [x + 0.94, y + 0.32],
            [x + 0.94, y + 0.68],
            [x + 0.68, y + 0.68],
            [x + 0.68, y + 0.94],
            [x + 0.32, y + 0.94],
            [x + 0.32, y + 0.68],
            [x + 0.06, y + 0.68],
            [x + 0.06, y + 0.32],
            [x + 0.32, y + 0.32],
          ]);
          break;

        case 'star': {
          const cx = x + 0.5;
          const cy = y + 0.5;
          d +=
            `M${fmt(cx)} ${fmt(y + 0.04)}` +
            `Q${fmt(cx + 0.08)} ${fmt(cy - 0.08)} ${fmt(x + 0.96)} ${fmt(cy)}` +
            `Q${fmt(cx + 0.08)} ${fmt(cy + 0.08)} ${fmt(cx)} ${fmt(y + 0.96)}` +
            `Q${fmt(cx - 0.08)} ${fmt(cy + 0.08)} ${fmt(x + 0.04)} ${fmt(cy)}` +
            `Q${fmt(cx - 0.08)} ${fmt(cy - 0.08)} ${fmt(cx)} ${fmt(y + 0.04)}Z`;
          break;
        }

        case 'diamond':
          d += polygonPoints([
            [x + 0.5, y + 0.04],
            [x + 0.96, y + 0.5],
            [x + 0.5, y + 0.96],
            [x + 0.04, y + 0.5],
          ]);
          break;
      }
    }
  }

  return d;
}

export interface GeneratedQrPaths {
  numModules: number;
  totalSize: number;
  margin: number;
  bodyPath: string;
  eyeFramePath: string;
  eyeBallPath: string;
}

function isFinderModule(r: number, c: number, N: number): boolean {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= N - 7;
  const inBottomLeft = r >= N - 7 && c < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

export function generateQrPaths(
  value: string,
  options: {
    shape?: Partial<QrShapeConfig>;
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
    margin?: number;
    excavateCenterFraction?: number;
  } = {}
): GeneratedQrPaths {
  const bodyShape = options.shape?.bodyShape || 'square';
  const eyeFrameShape = options.shape?.eyeFrameShape || 'square';
  const eyeBallShape = options.shape?.eyeBallShape || 'square';
  const margin = options.margin ?? 0;
  const level = options.errorCorrectionLevel || 'H';

  const qr = QRCode.create(value || 'https://dynamicqr.co', { errorCorrectionLevel: level });
  const N = qr.modules.size;
  const excavateFrac = options.excavateCenterFraction ?? 0;
  const excavateRadius = excavateFrac > 0 ? Math.floor((N * excavateFrac) / 2) : -1;
  const centerIdx = Math.floor(N / 2);

  const grid: ModuleGridAccessor = {
    size: N,
    get: (r, c) => {
      if (isFinderModule(r, c, N)) return false;
      if (
        excavateRadius >= 0 &&
        Math.abs(r - centerIdx) <= excavateRadius &&
        Math.abs(c - centerIdx) <= excavateRadius
      ) {
        return false;
      }
      return Boolean(qr.modules.get(r, c));
    },
  };

  const bodyPath = buildBodyPathFromGrid(grid, bodyShape, margin, margin);

  const eyeOrigins: [number, number][] = [
    [margin, margin],
    [margin + N - 7, margin],
    [margin, margin + N - 7],
  ];

  const eyeFramePath = eyeOrigins
    .map(([ox, oy]) => buildSingleEyeFramePath(eyeFrameShape, ox, oy))
    .join('');

  const eyeBallPath = eyeOrigins
    .map(([ox, oy]) => buildSingleEyeBallPath(eyeBallShape, ox + 2, oy + 2))
    .join('');

  return {
    numModules: N,
    totalSize: N + margin * 2,
    margin,
    bodyPath,
    eyeFramePath,
    eyeBallPath,
  };
}

/**
 * Renders a styled QR code directly onto an HTML5 Canvas 2D context at (destX, destY, destSize).
 */
export function drawStyledQrOnCanvas(
  ctx: CanvasRenderingContext2D,
  value: string,
  destX: number,
  destY: number,
  destSize: number,
  options: {
    shape?: Partial<QrShapeConfig>;
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
    fgColor?: string | CanvasGradient;
    eyeFrameColor?: string | CanvasGradient;
    eyeBallColor?: string | CanvasGradient;
    bgColor?: string;
    margin?: number;
    excavateCenterFraction?: number;
  } = {}
) {
  const paths = generateQrPaths(value, {
    shape: options.shape,
    errorCorrectionLevel: options.errorCorrectionLevel || 'H',
    margin: options.margin ?? 0,
    excavateCenterFraction: options.excavateCenterFraction,
  });

  if (options.bgColor && options.bgColor !== 'transparent') {
    ctx.fillStyle = options.bgColor;
    ctx.fillRect(destX, destY, destSize, destSize);
  }

  const scale = destSize / paths.totalSize;
  const fg = options.fgColor || '#11140F';
  const frameFill = options.eyeFrameColor || fg;
  const ballFill = options.eyeBallColor || fg;

  ctx.save();
  ctx.translate(destX, destY);
  ctx.scale(scale, scale);

  if (paths.bodyPath) {
    ctx.fillStyle = fg;
    ctx.fill(new Path2D(paths.bodyPath), 'nonzero');
  }
  if (paths.eyeFramePath) {
    ctx.fillStyle = frameFill;
    ctx.fill(new Path2D(paths.eyeFramePath), 'evenodd');
  }
  if (paths.eyeBallPath) {
    ctx.fillStyle = ballFill;
    ctx.fill(new Path2D(paths.eyeBallPath), 'evenodd');
  }

  ctx.restore();
}

export type QrCenterImageCrop = 'square' | 'rounded' | 'circle';

/**
 * Draws an uploaded photo/logo centered inside the QR code with aspect-ratio cover cropping
 * so portrait or landscape photos never stretch, and optional square/rounded/circle clipping.
 */
export function drawCenterImageOnCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  qrDestX: number,
  qrDestY: number,
  qrDestSize: number,
  fraction = 0.24,
  crop: QrCenterImageCrop = 'square'
) {
  const boxSize = qrDestSize * fraction;
  const x = qrDestX + (qrDestSize - boxSize) / 2;
  const y = qrDestY + (qrDestSize - boxSize) / 2;

  const iw = img.naturalWidth || img.width || boxSize;
  const ih = img.naturalHeight || img.height || boxSize;
  const side = Math.min(iw, ih);
  const sx = (iw - side) / 2;
  const sy = (ih - side) / 2;

  ctx.save();
  ctx.beginPath();
  if (crop === 'circle') {
    ctx.arc(x + boxSize / 2, y + boxSize / 2, boxSize / 2, 0, Math.PI * 2);
  } else if (crop === 'rounded') {
    const r = boxSize * 0.16;
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + boxSize - r, y);
    ctx.quadraticCurveTo(x + boxSize, y, x + boxSize, y + r);
    ctx.lineTo(x + boxSize, y + boxSize - r);
    ctx.quadraticCurveTo(x + boxSize, y + boxSize, x + boxSize - r, y + boxSize);
    ctx.lineTo(x + r, y + boxSize);
    ctx.quadraticCurveTo(x, y + boxSize, x, y + boxSize - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  } else {
    ctx.rect(x, y, boxSize, boxSize);
  }
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(img, sx, sy, side, side, x, y, boxSize, boxSize);
  ctx.restore();
}

/**
 * Generates a pure, self-contained Vector SVG string matching the exact selected QR shapes.
 */
export function generateStyledVectorSvg(
  value: string,
  options: {
    shape?: Partial<QrShapeConfig>;
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
    fgColor?: string;
    eyeFrameColor?: string;
    eyeBallColor?: string;
    gradientColors?: [string, string] | null;
    gradientType?: 'linear' | 'radial';
    gradientAngle?: number;
    bgColor?: string;
    margin?: number;
    title?: string;
    description?: string;
    excavateCenterFraction?: number;
    centerImage?: {
      href: string;
      fraction?: number;
      crop?: QrCenterImageCrop;
      paddingPct?: number;
      bgColor?: string;
    } | null;
  } = {}
): string {
  const paths = generateQrPaths(value, {
    shape: options.shape,
    errorCorrectionLevel: options.errorCorrectionLevel || 'H',
    margin: options.margin ?? 2,
    excavateCenterFraction:
      options.excavateCenterFraction ?? options.centerImage?.fraction ?? 0,
  });

  const fgColor = options.fgColor || '#11140F';
  const bgColor = options.bgColor;
  const hasGradient = Boolean(options.gradientColors && options.gradientColors.length >= 2);
  // Deterministic short ID suffix prevents <defs> ID collisions when multiple inline SVGs share a DOM
  const idSeed = `${value}|${fgColor}|${options.gradientColors?.[0] || ''}|${options.gradientColors?.[1] || ''}|${options.centerImage?.crop || ''}`;
  let idHash = 5381;
  for (let i = 0; i < idSeed.length; i++) {
    idHash = ((idHash << 5) + idHash + idSeed.charCodeAt(i)) >>> 0;
  }
  const idSuffix = idHash.toString(36).slice(0, 6);
  const gradId = `dqr-grad-${idSuffix}`;
  const clipId = `dqr-img-clip-${idSuffix}`;
  const bodyFill = hasGradient ? `url(#${gradId})` : fgColor;
  const frameFill = options.eyeFrameColor || bodyFill;
  const ballFill = options.eyeBallColor || bodyFill;

  const esc = (s: string) =>
    s
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const centerImg = options.centerImage;
  const imgFraction = centerImg?.fraction ?? 0.24;
  const imgCrop = centerImg?.crop ?? 'square';
  const imgPadPct =
    typeof centerImg?.paddingPct === 'number' && Number.isFinite(centerImg.paddingPct)
      ? Math.max(0, Math.min(25, centerImg.paddingPct)) / 100
      : 0;
  const imgBgColor = centerImg?.bgColor || '#FFFFFF';
  const plateBox = paths.numModules * imgFraction;
  const imgBox = plateBox * (1 - imgPadPct * 2);
  const plateX = (paths.totalSize - plateBox) / 2;
  const plateY = (paths.totalSize - plateBox) / 2;
  const imgX = (paths.totalSize - imgBox) / 2;
  const imgY = (paths.totalSize - imgBox) / 2;

  const buildGradientDef = () => {
    if (!hasGradient) return '';
    const c0 = esc(options.gradientColors![0]);
    const c1 = esc(options.gradientColors![1]);
    if (options.gradientType === 'radial') {
      return `<radialGradient id="${gradId}" cx="50%" cy="50%" r="65%"><stop offset="0%" stop-color="${c0}"/><stop offset="100%" stop-color="${c1}"/></radialGradient>`;
    }
    const rawAngle =
      typeof options.gradientAngle === 'number' && Number.isFinite(options.gradientAngle)
        ? ((options.gradientAngle % 360) + 360) % 360
        : 135;
    const rad = ((rawAngle - 90) * Math.PI) / 180;
    const x1 = Number((50 - Math.cos(rad) * 50).toFixed(1));
    const y1 = Number((50 - Math.sin(rad) * 50).toFixed(1));
    const x2 = Number((50 + Math.cos(rad) * 50).toFixed(1));
    const y2 = Number((50 + Math.sin(rad) * 50).toFixed(1));
    return `<linearGradient id="${gradId}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%"><stop offset="0%" stop-color="${c0}"/><stop offset="100%" stop-color="${c1}"/></linearGradient>`;
  };
  const gradDef = buildGradientDef();

  let clipDef = '';
  if (centerImg?.href && imgCrop !== 'square') {
    if (imgCrop === 'circle') {
      clipDef = `<clipPath id="${clipId}"><circle cx="${fmt(imgX + imgBox / 2)}" cy="${fmt(
        imgY + imgBox / 2
      )}" r="${fmt(imgBox / 2)}"/></clipPath>`;
    } else {
      clipDef = `<clipPath id="${clipId}"><rect x="${fmt(imgX)}" y="${fmt(imgY)}" width="${fmt(
        imgBox
      )}" height="${fmt(imgBox)}" rx="${fmt(imgBox * 0.16)}"/></clipPath>`;
    }
  }

  const defs = gradDef || clipDef ? `<defs>${gradDef}${clipDef}</defs>` : '';

  const bgRect =
    bgColor && bgColor !== 'transparent' && bgColor !== '#00000000'
      ? `<rect width="${paths.totalSize}" height="${paths.totalSize}" fill="${esc(bgColor)}"/>`
      : '';

  const titleEl = options.title ? `<title>${esc(options.title)}</title>` : '';
  const descEl = options.description ? `<desc>${esc(options.description)}</desc>` : '';

  const safeHref = (() => {
    const href = centerImg?.href?.trim();
    if (!href) return null;
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(href)) return href;
    try {
      const parsed = new URL(href);
      if (parsed.protocol === 'https:') return parsed.toString();
    } catch {}
    return null;
  })();

  const plateEl =
    safeHref && imgBgColor !== 'transparent'
      ? imgCrop === 'circle'
        ? `<circle cx="${fmt(plateX + plateBox / 2)}" cy="${fmt(plateY + plateBox / 2)}" r="${fmt(plateBox / 2)}" fill="${esc(imgBgColor)}"/>`
        : `<rect x="${fmt(plateX)}" y="${fmt(plateY)}" width="${fmt(plateBox)}" height="${fmt(plateBox)}"${
            imgCrop === 'rounded' ? ` rx="${fmt(plateBox * 0.16)}"` : ''
          } fill="${esc(imgBgColor)}"/>`
      : '';

  const imageEl = safeHref
    ? `${plateEl}<image href="${esc(safeHref)}" x="${fmt(imgX)}" y="${fmt(imgY)}" width="${fmt(
        imgBox
      )}" height="${fmt(imgBox)}" preserveAspectRatio="xMidYMid slice"${
        imgCrop !== 'square' ? ` clip-path="url(#${clipId})"` : ''
      }/>`
    : '';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 ${paths.totalSize} ${paths.totalSize}" shape-rendering="geometricPrecision">` +
    titleEl +
    descEl +
    defs +
    bgRect +
    (paths.bodyPath ? `<path d="${paths.bodyPath}" fill="${esc(bodyFill)}"/>` : '') +
    (paths.eyeFramePath ? `<path d="${paths.eyeFramePath}" fill="${esc(frameFill)}" fill-rule="evenodd"/>` : '') +
    (paths.eyeBallPath ? `<path d="${paths.eyeBallPath}" fill="${esc(ballFill)}" fill-rule="evenodd"/>` : '') +
    imageEl +
    `</svg>`
  );
}
