'use client';

import React, { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

interface GrowingTreeCanvasProps {
  /** Continuous normalized growth progress: 0 = seed, 1 = full adult fruiting tree */
  progress: number;
  className?: string;
}

interface BranchSeg {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  w0: number;
  w1: number;
  start: number;
  end: number;
  depth: number;
}

interface RootSeg {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  w0: number;
  start: number;
  end: number;
}

interface LeafNode {
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number;
  birth: number;
  dur: number;
  color: string;
  phase: number;
}

interface FruitNode {
  x: number;
  y: number;
  radius: number;
  birth: number;
  color: string;
  glow: string;
  phase: number;
}

interface TreeModel {
  branches: BranchSeg[];
  roots: RootSeg[];
  leaves: LeafNode[];
  fruits: FruitNode[];
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Generates a balanced, realistic deterministic broadleaf tree once in memory.
 * Normalized logical space: 520 × 520 with soil horizon at y = 452.
 */
function buildTreeModel(): TreeModel {
  const rand = mulberry32(20261225);
  const branches: BranchSeg[] = [];
  const roots: RootSeg[] = [];
  const leaves: LeafNode[] = [];
  const fruits: FruitNode[] = [];

  const leafPalette = ['#064E3B', '#006B47', '#007A52', '#00A876', '#1FC78E', '#34D59A', '#00E9A3'];
  const fruitPalette = [
    { color: '#00E9A3', glow: 'rgba(0,233,163,0.65)' },
    { color: '#F5B938', glow: 'rgba(245,185,56,0.65)' },
    { color: '#FF7849', glow: 'rgba(255,120,73,0.6)' },
    { color: '#34D59A', glow: 'rgba(52,213,154,0.68)' },
  ];

  // Grounded roots fanning smoothly downward beneath the soil line
  const rootDefs: Array<[number, number, number, number, number]> = [
    [-22, 16, -68, 34, 6.2],
    [-12, 18, -36, 44, 4.4],
    [22, 16, 70, 34, 6.2],
    [12, 18, 38, 46, 4.4],
    [0, 20, -6, 48, 3.6],
    [-42, 26, -108, 40, 3.2],
    [42, 26, 110, 40, 3.2],
  ];
  rootDefs.forEach(([cxOff, cyOff, xOff, yOff, w0], idx) => {
    roots.push({
      x0: 260,
      y0: 452,
      cx: 260 + cxOff,
      cy: 452 + cyOff,
      x1: 260 + xOff,
      y1: 452 + yOff,
      w0,
      start: 0.04 + idx * 0.025,
      end: 0.24 + idx * 0.03,
    });
  });

  // Recursive organic branch generator (depth 0 = main trunk -> depth 5 = slender shoots)
  const grow = (
    x0: number,
    y0: number,
    angle: number,
    length: number,
    w0: number,
    depth: number,
    startT: number
  ) => {
    const curveBend = (rand() - 0.5) * (depth === 0 ? 22 : length * 0.24);
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    const x1 = x0 + Math.cos(angle) * length;
    const y1 = y0 + Math.sin(angle) * length;
    const cx = (x0 + x1) / 2 + nx * curveBend;
    const cy = (y0 + y1) / 2 + ny * curveBend;

    const segDur = depth === 0 ? 0.16 : 0.11 + depth * 0.008;
    const endT = Math.min(0.76, startT + segDur);
    const w1 = depth >= 4 ? Math.max(0.8, w0 * 0.58) : w0 * 0.72;

    branches.push({ x0, y0, cx, cy, x1, y1, w0, w1, start: startT, end: endT, depth });

    // Foliage & blossoms sprout organically along outer branches (depths 2..5)
    if (depth >= 2) {
      const leafCount = depth === 2 ? 2 : depth === 3 ? 4 : depth === 4 ? 6 : 8;
      for (let i = 0; i < leafCount; i++) {
        const along = depth === 2 ? 0.55 + rand() * 0.45 : 0.25 + rand() * 0.75;
        const omt = 1 - along;
        const bx = omt * omt * x0 + 2 * omt * along * cx + along * along * x1;
        const by = omt * omt * y0 + 2 * omt * along * cy + along * along * y1;
        const spread = (rand() - 0.5) * 2.1;
        const lAngle = angle + spread;
        const isHigh = by < 245;
        const colorIdx = isHigh
          ? Math.floor(2 + rand() * (leafPalette.length - 2))
          : Math.floor(rand() * (leafPalette.length - 1));
        leaves.push({
          x: bx + (rand() - 0.5) * 14,
          y: by + (rand() - 0.5) * 12,
          angle: lAngle,
          length: 9 + rand() * 9.5,
          width: 4.5 + rand() * 4.5,
          birth: Math.min(0.82, Math.max(0.46, endT - 0.04 + rand() * 0.14)),
          dur: 0.1 + rand() * 0.08,
          color: leafPalette[colorIdx],
          phase: rand() * Math.PI * 2,
        });
      }
    }

    // Subtle ripe glowing fruits on outer twigs
    if (depth >= 4 && rand() > 0.72 && fruits.length < 18 && y1 < 330) {
      const p = fruitPalette[Math.floor(rand() * fruitPalette.length)];
      fruits.push({
        x: x1 + (rand() - 0.5) * 10,
        y: y1 + 4 + rand() * 8,
        radius: 4.5 + rand() * 3.1,
        birth: Math.min(0.92, 0.76 + rand() * 0.15),
        color: p.color,
        glow: p.glow,
        phase: rand() * Math.PI * 2,
      });
    }

    if (depth >= 5) return;

    if (depth === 0) {
      // Main lower trunk splits gracefully into central upper trunk + 2 main lateral boughs
      grow(x1, y1, -Math.PI / 2 - 0.04 + (rand() - 0.5) * 0.08, 76, w1, 1, endT - 0.03);
      grow(x1, y1, -Math.PI / 2 - 0.62, 68, w1 * 0.78, 2, endT - 0.01);
      grow(x1, y1, -Math.PI / 2 + 0.58, 70, w1 * 0.8, 2, endT);
      // Mid-low side shoot for balanced natural canopy width
      const mx = 0.25 * x0 + 0.5 * cx + 0.25 * x1;
      const my = 0.25 * y0 + 0.5 * cy + 0.25 * y1;
      grow(mx, my, -Math.PI / 2 - 0.84, 52, w0 * 0.45, 2, startT + 0.18);
      grow(mx, my + 8, -Math.PI / 2 + 0.82, 54, w0 * 0.45, 2, startT + 0.2);
      return;
    }

    const children = depth === 1 ? 3 : depth === 4 ? (rand() > 0.35 ? 2 : 1) : 2;
    for (let i = 0; i < children; i++) {
      const fan =
        children === 3
          ? (i - 1) * (0.48 + rand() * 0.14)
          : (i === 0 ? -1 : 1) * (0.3 + rand() * 0.28);
      const nextAngle = angle + fan + (rand() - 0.5) * 0.12;
      // Gently bias outer twigs upward so canopy feels lush and arched
      const biasAngle = nextAngle + (-Math.PI / 2 - nextAngle) * 0.12;
      const nextLen = length * (0.71 + rand() * 0.14);
      grow(x1, y1, biasAngle, nextLen, w1, depth + 1, endT - 0.02 + rand() * 0.02);
    }
  };

  grow(260, 452, -Math.PI / 2, 102, 21, 0, 0.12);

  return { branches, roots, leaves, fruits };
}

function drawQuadSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number
) {
  const steps = 10;
  const maxS = Math.max(1, Math.round(steps * t));
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i <= maxS; i++) {
    const u = (i / steps) * (t < 1 ? Math.min(1, t / (maxS / steps)) : 1);
    const uu = Math.min(t, u);
    const omt = 1 - uu;
    const px = omt * omt * x0 + 2 * omt * uu * cx + uu * uu * x1;
    const py = omt * omt * y0 + 2 * omt * uu * cy + uu * uu * y1;
    ctx.lineTo(px, py);
  }
  ctx.stroke();
}

export default function GrowingTreeCanvas({ progress, className = '' }: GrowingTreeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modelRef = useRef<TreeModel | null>(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(() => {
    if (!modelRef.current) {
      modelRef.current = buildTreeModel();
    }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !modelRef.current) return;

    const model = modelRef.current;
    const LOGICAL = 520;
    let rafId = 0;
    const reduced = prefersReducedMotion();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = LOGICAL * dpr;
      canvas.height = LOGICAL * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const render = (now: number) => {
      const p = clamp01(reduced ? 1 : progressRef.current);
      const timeSec = reduced ? 0 : now * 0.001;

      ctx.clearRect(0, 0, LOGICAL, LOGICAL);

      // Soft ambient crown glow rising with foliage
      const canopyGlow = clamp01((p - 0.35) / 0.65);
      if (canopyGlow > 0.01) {
        const g = ctx.createRadialGradient(260, 215, 18, 260, 215, 225);
        g.addColorStop(0, `rgba(0, 233, 163, ${0.18 * canopyGlow})`);
        g.addColorStop(0.55, `rgba(0, 122, 82, ${0.09 * canopyGlow})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, LOGICAL, LOGICAL);
      }

      // Soil horizon line & gentle soft earth mound
      ctx.save();
      const soilGrad = ctx.createRadialGradient(260, 454, 10, 260, 454, 145);
      soilGrad.addColorStop(0, 'rgba(0, 168, 118, 0.24)');
      soilGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = soilGrad;
      ctx.beginPath();
      ctx.ellipse(260, 454, 145, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(0, 233, 163, 0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(76, 452);
      ctx.lineTo(444, 452);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 1. Roots growing downward beneath the soil
      ctx.save();
      ctx.lineCap = 'round';
      for (const r of model.roots) {
        const rp = easeOutCubic(clamp01((p - r.start) / (r.end - r.start)));
        if (rp <= 0.01) continue;
        ctx.strokeStyle = 'rgba(52, 213, 154, 0.5)';
        ctx.lineWidth = r.w0 * (0.45 + rp * 0.55);
        drawQuadSegment(ctx, r.x0, r.y0, r.cx, r.cy, r.x1, r.y1, rp);
      }
      ctx.restore();

      // 2. Germinating Seed (Phase 1)
      if (p < 0.34) {
        const fadeOut = 1 - clamp01((p - 0.16) / 0.18);
        const seedScale = 0.85 + Math.sin(clamp01(p / 0.12) * Math.PI * 0.5) * 0.22;
        ctx.save();
        ctx.globalAlpha = fadeOut;
        ctx.translate(260, 452);
        ctx.scale(seedScale, seedScale);
        ctx.fillStyle = '#007A52';
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 7.5, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#00E9A3';
        ctx.beginPath();
        ctx.ellipse(-3, -2, 5, 2.3, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. Early sprouting tender cotyledon leaves (Phase 2)
      if (p > 0.06 && p < 0.55) {
        const sp = easeOutCubic(clamp01((p - 0.06) / 0.18));
        const fade = 1 - clamp01((p - 0.34) / 0.21);
        ctx.save();
        ctx.globalAlpha = fade;
        const tipY = 450 - sp * 46;
        ctx.strokeStyle = '#34D59A';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(260, 452);
        ctx.quadraticCurveTo(255, 452 - sp * 24, 260, tipY);
        ctx.stroke();

        // Two baby curved leaves unfurling
        const drawBabyLeaf = (dir: number) => {
          ctx.save();
          ctx.translate(260, tipY + 4);
          ctx.rotate(dir * (0.62 - (1 - sp) * 0.35));
          ctx.scale(sp, sp);
          ctx.fillStyle = dir < 0 ? '#00E9A3' : '#34D59A';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(dir * 12, -13, dir * 24, -4);
          ctx.quadraticCurveTo(dir * 12, 6, 0, 0);
          ctx.fill();
          ctx.restore();
        };
        drawBabyLeaf(-1);
        drawBabyLeaf(1);
        ctx.restore();
      }

      // 4. Tapered organic trunk, limbs & slender twigs (Phases 3–4)
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const trunkThickBoost = 0.38 + clamp01(p / 0.72) * 0.62;
      for (const b of model.branches) {
        const bp = easeOutCubic(clamp01((p - b.start) / (b.end - b.start)));
        if (bp <= 0.01) continue;

        const avgW = ((b.w0 + b.w1) * 0.5) * (b.depth === 0 ? trunkThickBoost : 0.65 + bp * 0.35);
        // Subtle gentle sway on thin outer twigs when grown
        const sway = b.depth >= 3 ? Math.sin(timeSec * 1.15 + b.x1 * 0.025) * 1.8 * p : 0;

        ctx.strokeStyle = b.depth <= 1 ? '#3F342C' : b.depth === 2 ? '#4A3F35' : '#2C5141';
        ctx.lineWidth = avgW;
        drawQuadSegment(ctx, b.x0, b.y0, b.cx, b.cy, b.x1 + sway, b.y1, bp);

        // Delicate emerald rim highlight along inner sap path
        if (b.depth <= 2) {
          ctx.strokeStyle = `rgba(0, 233, 163, ${b.depth === 0 ? 0.24 : 0.2})`;
          ctx.lineWidth = Math.max(1, avgW * 0.2);
          drawQuadSegment(ctx, b.x0 + 1, b.y0, b.cx + 1, b.cy, b.x1 + sway, b.y1, bp);
        }
      }
      ctx.restore();

      // 5. Layered botanical pointed leaves unfurling across the crown (Phase 5)
      for (const leaf of model.leaves) {
        const raw = clamp01((p - leaf.birth) / leaf.dur);
        if (raw <= 0.01) continue;
        const lp = easeOutBack(raw);
        const breeze = Math.sin(timeSec * 1.35 + leaf.phase) * 0.08 * clamp01((p - 0.6) / 0.4);

        ctx.save();
        ctx.translate(leaf.x, leaf.y);
        ctx.rotate(leaf.angle + breeze);
        ctx.scale(lp, lp);
        ctx.globalAlpha = Math.min(0.95, 0.25 + raw * 0.72);
        ctx.fillStyle = leaf.color;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(leaf.length * 0.45, -leaf.width, leaf.length, 0);
        ctx.quadraticCurveTo(leaf.length * 0.45, leaf.width, 0, 0);
        ctx.fill();
        ctx.restore();
      }

      // 6. Blossoms & ripening glowing fruits (Phase 6)
      for (const f of model.fruits) {
        const raw = clamp01((p - f.birth) / 0.12);
        if (raw <= 0.01) continue;
        const fp = easeOutBack(raw);
        const bob = Math.sin(timeSec * 1.6 + f.phase) * 1.4;

        ctx.save();
        ctx.translate(f.x, f.y + bob);
        ctx.scale(fp, fp);

        // Ambient fruit glow halo
        const hg = ctx.createRadialGradient(0, 0, 1, 0, 0, f.radius * 2.8);
        hg.addColorStop(0, f.glow);
        hg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(0, 0, f.radius * 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Blossom ring briefly right before ripening into fruit
        if (raw < 0.45) {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * f.radius * 0.9, Math.sin(a) * f.radius * 0.9, f.radius * 0.52, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
          ctx.fill();
          // Crisp specular highlight
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath();
          ctx.arc(-f.radius * 0.28, -f.radius * 0.3, f.radius * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (!reduced) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      role="img"
      aria-label="Animated organic tree growing smoothly from seed and roots through sapling, branching limbs, blooming leaves, and ripening fruits"
    />
  );
}
