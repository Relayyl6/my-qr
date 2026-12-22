import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [r + m, g + m, b + m];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(hslA: [number, number, number], hslB: [number, number, number]): number {
  const l1 = relativeLuminance(hslToRgb(...hslA));
  const l2 = relativeLuminance(hslToRgb(...hslB));
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

function parseTokens(css: string, blockSelector: string): Record<string, [number, number, number]> {
  const idx = css.indexOf(blockSelector);
  assert.notEqual(idx, -1, `Block ${blockSelector} not found in globals.css`);
  const start = css.indexOf('{', idx);
  const end = css.indexOf('}', start);
  const body = css.slice(start + 1, end);
  const tokens: Record<string, [number, number, number]> = {};
  for (const line of body.split('\n')) {
    const m = line.match(/--([a-z0-9-]+)\s*:\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/i);
    if (m) {
      tokens[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4])];
    }
  }
  return tokens;
}

test('WCAG AA contrast holds across light and dark semantic token pairs', () => {
  const css = fs.readFileSync(path.join(process.cwd(), 'app/globals.css'), 'utf8');
  const light = parseTokens(css, ':root');
  const dark = parseTokens(css, '.dark,');

  const pairs: Array<[string, string, number]> = [
    ['foreground', 'background', 4.5],
    ['card-foreground', 'card', 4.5],
    ['muted-foreground', 'background', 4.5],
    ['muted-foreground', 'card', 4.5],
    ['primary-foreground', 'primary', 4.5],
    ['brand-foreground', 'brand', 4.5],
    ['destructive-foreground', 'destructive', 4.5],
    ['brand', 'background', 4.5],
    ['brand', 'card', 4.5],
  ];

  for (const [themeName, tokens] of [
    ['light', light],
    ['dark', dark],
  ] as const) {
    for (const [fg, bg, min] of pairs) {
      assert.ok(tokens[fg], `Missing --${fg} in ${themeName}`);
      assert.ok(tokens[bg], `Missing --${bg} in ${themeName}`);
      const ratio = contrastRatio(tokens[fg], tokens[bg]);
      assert.ok(
        ratio >= min,
        `${themeName}: contrast(--${fg}, --${bg}) = ${ratio.toFixed(2)} < ${min}`
      );
    }
  }
});

test('globals.css defines unified :focus-visible ring and prefers-reduced-motion guard', () => {
  const css = fs.readFileSync(path.join(process.cwd(), 'app/globals.css'), 'utf8');
  assert.match(css, /:focus-visible\s*\{/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});
