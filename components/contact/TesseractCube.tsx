'use client';

import React, { useEffect, useRef } from 'react';

type Vec4 = [number, number, number, number];
type Vec3 = [number, number, number];

// 16 vertices of a unit 4D hypercube (tesseract)
const VERTICES_4D: Vec4[] = [];
for (let i = 0; i < 16; i += 1) {
  VERTICES_4D.push([
    i & 1 ? 1 : -1,
    i & 2 ? 1 : -1,
    i & 4 ? 1 : -1,
    i & 8 ? 1 : -1,
  ]);
}

// 32 edges connecting vertices differing in exactly one bit
const EDGES_4D: Array<[number, number]> = [];
for (let i = 0; i < 16; i += 1) {
  for (let bit = 0; bit < 4; bit += 1) {
    const j = i ^ (1 << bit);
    if (j > i) EDGES_4D.push([i, j]);
  }
}

// 24 square faces of the tesseract for subtle volumetric glass sheen
const FACES_4D: Array<[number, number, number, number]> = [];
for (let b1 = 0; b1 < 4; b1 += 1) {
  for (let b2 = b1 + 1; b2 < 4; b2 += 1) {
    const otherBits = [0, 1, 2, 3].filter((b) => b !== b1 && b !== b2);
    for (let combo = 0; combo < 4; combo += 1) {
      const base =
        ((combo & 1) ? 1 << otherBits[0] : 0) |
        ((combo & 2) ? 1 << otherBits[1] : 0);
      FACES_4D.push([
        base,
        base | (1 << b1),
        base | (1 << b1) | (1 << b2),
        base | (1 << b2),
      ]);
    }
  }
}

function rotate4D(v: Vec4, aXW: number, aYW: number, aZW: number, aXY: number, aXZ: number): Vec4 {
  let [x, y, z, w] = v;

  // XW plane rotation (classic 4D inside-out hypercube turn)
  let c = Math.cos(aXW);
  let s = Math.sin(aXW);
  let nx = x * c - w * s;
  let nw = x * s + w * c;
  x = nx;
  w = nw;

  // ZW plane rotation
  c = Math.cos(aZW);
  s = Math.sin(aZW);
  let nz = z * c - w * s;
  nw = z * s + w * c;
  z = nz;
  w = nw;

  // YW plane rotation
  c = Math.cos(aYW);
  s = Math.sin(aYW);
  let ny = y * c - w * s;
  nw = y * s + w * c;
  y = ny;
  w = nw;

  // 3D XY tilt
  c = Math.cos(aXY);
  s = Math.sin(aXY);
  nx = x * c - y * s;
  ny = x * s + y * c;
  x = nx;
  y = ny;

  // 3D XZ spin
  c = Math.cos(aXZ);
  s = Math.sin(aXZ);
  nx = x * c - z * s;
  nz = x * s + z * c;
  x = nx;
  z = nz;

  return [x, y, z, w];
}

export default function TesseractCube({
  glassMode = 'clear',
  className = '',
}: {
  glassMode?: 'frosted' | 'clear' | 'blur';
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef({ targetX: 0, targetY: 0, x: 0, y: 0, dragging: false, lastX: 0, lastY: 0 });
  const modeRef = useRef(glassMode);
  modeRef.current = glassMode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = 320;
    let height = 320;
    let angle = 0.55;
    let lastTs = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(200, rect.width);
      height = Math.max(200, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const drawFrame = (t: number) => {
      const p = pointerRef.current;
      p.x += (p.targetX - p.x) * 0.08;
      p.y += (p.targetY - p.y) * 0.08;

      const isDark =
        typeof document !== 'undefined' &&
        document.documentElement.classList.contains('dark');

      const mode = modeRef.current;
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const baseScale = Math.min(width, height) * 0.125;

      // Ambient radial halo directly behind the hypercube
      const halo = ctx.createRadialGradient(cx, cy, baseScale * 0.12, cx, cy, baseScale * 2.15);
      if (isDark) {
        halo.addColorStop(0, mode === 'clear' ? 'rgba(0, 233, 163, 0.26)' : 'rgba(0, 233, 163, 0.18)');
        halo.addColorStop(0.45, 'rgba(56, 189, 248, 0.09)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        halo.addColorStop(0, mode === 'clear' ? 'rgba(0, 122, 82, 0.18)' : 'rgba(0, 233, 163, 0.16)');
        halo.addColorStop(0.48, 'rgba(56, 189, 248, 0.08)');
        halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
      }
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);

      const aXW = t * 0.72 + p.x * 0.9;
      const aZW = t * 0.48 + p.y * 0.85;
      const aYW = t * 0.31;
      const aXY = 0.42 + p.y * 0.4;
      const aXZ = t * 0.24 + p.x * 0.65;

      const projected: Array<{ x: number; y: number; z: number; w: number; depth: number }> =
        VERTICES_4D.map((v) => {
          const [x4, y4, z4, w4] = rotate4D(v, aXW, aYW, aZW, aXY, aXZ);
          // 4D -> 3D perspective projection
          const d4 = 2.85;
          const s4 = 1 / (d4 - w4);
          const v3: Vec3 = [x4 * s4, y4 * s4, z4 * s4];
          // 3D -> 2D perspective projection
          const d3 = 2.35;
          const s3 = d3 / (d3 - v3[2]);
          const px = cx + v3[0] * baseScale * 3.1 * s3;
          const py = cy + v3[1] * baseScale * 3.1 * s3;
          const depth = Math.max(0, Math.min(1, (w4 + 1.5) / 3));
          return { x: px, y: py, z: v3[2], w: w4, depth };
        });

      // Subtle translucent faces sorted back-to-front
      const sortedFaces = FACES_4D.map((face) => ({
        face,
        avgW: face.reduce((acc, idx) => acc + projected[idx].w, 0) / 4,
        avgZ: face.reduce((acc, idx) => acc + projected[idx].z, 0) / 4,
      })).sort((a, b) => a.avgW - b.avgW || a.avgZ - b.avgZ);

      const faceAlphaBoost = mode === 'clear' ? 0.095 : mode === 'frosted' ? 0.065 : 0.045;
      for (const { face, avgW } of sortedFaces) {
        const dNorm = Math.max(0, Math.min(1, (avgW + 1.5) / 3));
        ctx.beginPath();
        ctx.moveTo(projected[face[0]].x, projected[face[0]].y);
        ctx.lineTo(projected[face[1]].x, projected[face[1]].y);
        ctx.lineTo(projected[face[2]].x, projected[face[2]].y);
        ctx.lineTo(projected[face[3]].x, projected[face[3]].y);
        ctx.closePath();

        const alpha = (0.28 + dNorm * 0.72) * faceAlphaBoost;
        ctx.fillStyle = isDark
          ? dNorm > 0.55
            ? `rgba(0, 233, 163, ${alpha})`
            : `rgba(56, 189, 248, ${alpha * 0.85})`
          : dNorm > 0.55
          ? `rgba(0, 122, 82, ${alpha * 1.1})`
          : `rgba(14, 165, 233, ${alpha * 0.7})`;
        ctx.fill();
      }

      // Edges sorted back-to-front with depth-coded color & glow
      const sortedEdges = EDGES_4D.map(([a, b]) => ({
        a,
        b,
        avgDepth: (projected[a].depth + projected[b].depth) / 2,
      })).sort((e1, e2) => e1.avgDepth - e2.avgDepth);

      ctx.lineCap = 'round';
      for (const { a, b, avgDepth } of sortedEdges) {
        const p1 = projected[a];
        const p2 = projected[b];
        const grad = ctx.createLinearGradient(p1.x, p1.y, p2.x, p2.y);

        const c1 = isDark
          ? `rgba(${Math.round(56 - avgDepth * 56)}, ${Math.round(189 + avgDepth * 44)}, ${Math.round(248 - avgDepth * 85)}, ${0.22 + avgDepth * 0.72})`
          : `rgba(${Math.round(15 + (1 - avgDepth) * 40)}, ${Math.round(118 + avgDepth * 26)}, ${Math.round(110 - avgDepth * 20)}, ${0.24 + avgDepth * 0.68})`;
        const c2 = isDark
          ? `rgba(${Math.round(20 + avgDepth * 195)}, ${Math.round(233)}, ${Math.round(180 + avgDepth * 50)}, ${0.28 + avgDepth * 0.68})`
          : `rgba(${Math.round(0 + (1 - avgDepth) * 18)}, ${Math.round(122 + avgDepth * 30)}, ${Math.round(82 + avgDepth * 20)}, ${0.3 + avgDepth * 0.65})`;

        grad.addColorStop(0, c1);
        grad.addColorStop(1, c2);

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 0.9 + avgDepth * 1.9;
        if (avgDepth > 0.58 && mode !== 'blur') {
          ctx.shadowColor = isDark ? 'rgba(0, 233, 163, 0.55)' : 'rgba(0, 122, 82, 0.35)';
          ctx.shadowBlur = avgDepth * (mode === 'clear' ? 12 : 7);
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.stroke();
      }
      ctx.shadowBlur = 0;

      // Vertices (depth-sized luminous nodes)
      const sortedVerts = [...projected].sort((a, b) => a.depth - b.depth);
      for (const v of sortedVerts) {
        const radius = 1.6 + v.depth * 3.1;
        ctx.beginPath();
        ctx.arc(v.x, v.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? v.depth > 0.65
            ? `rgba(255, 255, 255, ${0.7 + v.depth * 0.3})`
            : `rgba(0, 233, 163, ${0.35 + v.depth * 0.6})`
          : v.depth > 0.65
          ? `rgba(0, 122, 82, ${0.75 + v.depth * 0.25})`
          : `rgba(17, 20, 15, ${0.28 + v.depth * 0.45})`;
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (!prefersReduced) {
        angle += dt;
      }
      drawFrame(angle);
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    drawFrame(angle);
    if (!prefersReduced) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointerRef.current.dragging = true;
    pointerRef.current.lastX = e.clientX;
    pointerRef.current.lastY = e.clientY;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = pointerRef.current;
    if (p.dragging) {
      p.targetX += (e.clientX - p.lastX) * 0.012;
      p.targetY += (e.clientY - p.lastY) * 0.012;
      p.lastX = e.clientX;
      p.lastY = e.clientY;
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      p.targetX = nx * 1.1;
      p.targetY = ny * 0.9;
    }
  };

  const handlePointerUp = () => {
    pointerRef.current.dragging = false;
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      aria-label="Interactive animated 4D hypercube (tesseract)"
      className={`w-full h-full touch-none cursor-grab active:cursor-grabbing ${className}`}
    />
  );
}
