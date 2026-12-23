'use client';

import {
  resolveWrappedTheme,
  type WrappedSlide,
  type WrappedStory,
  type WrappedThemeConfig,
} from '@/lib/wrapped/compose';

export type ShareCardFormat = 'story_9_16' | 'square_1_1';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Renders a crisp, Spotify-grade 9:16 (1080x1920) or 1:1 (1200x1200) PNG
 * share card for either a single slide or a full Wrapped Summary poster.
 */
export async function renderWrappedShareCardBlob(options: {
  story: WrappedStory;
  slide?: WrappedSlide;
  mode?: 'slide' | 'summary';
  format?: ShareCardFormat;
  theme?: Partial<WrappedThemeConfig>;
}): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const format = options.format || 'story_9_16';
  const width = format === 'story_9_16' ? 1080 : 1200;
  const height = format === 'story_9_16' ? 1920 : 1200;
  const { config, preset } = resolveWrappedTheme(options.theme || options.story.theme);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // 1. Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, preset.bgGradient[0]);
  grad.addColorStop(0.55, preset.bgGradient[1]);
  grad.addColorStop(1, preset.bgGradient[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 2. Layered decorative motif
  ctx.save();
  if (config.pattern === 'aurora' || config.pattern === 'orbs') {
    const glow1 = ctx.createRadialGradient(
      width * 0.82,
      height * 0.18,
      20,
      width * 0.82,
      height * 0.18,
      width * 0.58
    );
    glow1.addColorStop(0, `${preset.accent}38`);
    glow1.addColorStop(1, `${preset.accent}00`);
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, width, height);

    const glow2 = ctx.createRadialGradient(
      width * 0.16,
      height * 0.84,
      20,
      width * 0.16,
      height * 0.84,
      width * 0.52
    );
    glow2.addColorStop(0, `${preset.accentSecondary}30`);
    glow2.addColorStop(1, `${preset.accentSecondary}00`);
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, width, height);
  } else if (config.pattern === 'grid') {
    ctx.strokeStyle = preset.isLight ? 'rgba(17,20,15,0.06)' : 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    const step = 72;
    for (let x = 0; x <= width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (config.pattern === 'waves') {
    ctx.strokeStyle = `${preset.accent}28`;
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      const baseY = height * 0.18 + i * (height * 0.14);
      ctx.moveTo(0, baseY);
      ctx.bezierCurveTo(
        width * 0.3,
        baseY - 70,
        width * 0.7,
        baseY + 70,
        width,
        baseY
      );
      ctx.stroke();
    }
  }
  ctx.restore();

  const fontStack =
    config.typography === 'editorial'
      ? 'Georgia, "Times New Roman", serif'
      : config.typography === 'mono'
        ? '"JetBrains Mono", "Courier New", monospace'
        : 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  const pad = format === 'story_9_16' ? 88 : 84;
  const contentW = width - pad * 2;

  // 3. Header brand & period pill
  ctx.fillStyle = preset.accent;
  ctx.font = `700 28px "JetBrains Mono", monospace`;
  ctx.fillText(`${config.brandName.toUpperCase()} WRAPPED`, pad, pad + 26);

  ctx.fillStyle = preset.textMuted;
  ctx.font = `600 26px "JetBrains Mono", monospace`;
  const periodText = options.story.periodLabel.toUpperCase();
  const periodW = ctx.measureText(periodText).width;
  ctx.fillText(periodText, width - pad - periodW, pad + 26);

  // Subtle top divider
  ctx.fillStyle = `${preset.accent}35`;
  ctx.fillRect(pad, pad + 56, contentW, 3);

  const isSummary = options.mode === 'summary' || !options.slide;

  if (isSummary) {
    // SUMMARY POSTER CARD (Spotify Finale Style)
    let y = format === 'story_9_16' ? 280 : 210;

    ctx.fillStyle = preset.textMuted;
    ctx.font = `700 28px "JetBrains Mono", monospace`;
    ctx.fillText('YEAR IN SCANS · SUMMARY', pad, y);
    y += 96;

    ctx.fillStyle = preset.accent;
    ctx.font = `900 ${format === 'story_9_16' ? 148 : 116}px ${fontStack}`;
    const totalStr = options.story.totalScans.toLocaleString('en-US');
    ctx.fillText(totalStr, pad, y);
    y += 58;

    ctx.fillStyle = preset.textPrimary;
    ctx.font = `700 44px ${fontStack}`;
    ctx.fillText('Total Live Scans', pad, y);
    y += 88;

    // Archetype highlight card
    const archetypeTitle =
      options.story.archetype?.title ||
      options.story.slides.find((s) => s.kind === 'archetype')?.headline ||
      'Dynamic Creator';
    const archetypeTagline =
      options.story.archetype?.tagline ||
      options.story.slides.find((s) => s.kind === 'archetype')?.subcopy ||
      'Connecting physical prints to live destinations.';

    const boxH = format === 'story_9_16' ? 250 : 200;
    drawRoundedRect(ctx, pad, y, contentW, boxH, 32);
    ctx.fillStyle = preset.cardSurface;
    ctx.fill();
    ctx.strokeStyle = `${preset.accent}50`;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = preset.accent;
    ctx.font = `700 24px "JetBrains Mono", monospace`;
    ctx.fillText('CREATOR ARCHETYPE', pad + 40, y + 58);

    ctx.fillStyle = preset.textPrimary;
    ctx.font = `800 50px ${fontStack}`;
    ctx.fillText(archetypeTitle, pad + 40, y + 122);

    ctx.fillStyle = preset.textMuted;
    ctx.font = `500 28px ${fontStack}`;
    const tagLines = wrapCanvasText(ctx, archetypeTagline, contentW - 80, 2);
    tagLines.forEach((line, i) => {
      ctx.fillText(line, pad + 40, y + 174 + i * 38);
    });

    y += boxH + 56;

    // Top 3 Key Stats Grid
    const highlightSlides = options.story.slides
      .filter((s) => !s.hidden && s.metric && s.kind !== 'total_scans' && s.kind !== 'outro')
      .slice(0, format === 'story_9_16' ? 4 : 3);

    const cols = format === 'story_9_16' ? 2 : Math.max(1, highlightSlides.length);
    const gap = 28;
    const tileW = (contentW - gap * (cols - 1)) / cols;
    const tileH = format === 'story_9_16' ? 210 : 185;

    highlightSlides.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const tx = pad + col * (tileW + gap);
      const ty = y + row * (tileH + gap);

      drawRoundedRect(ctx, tx, ty, tileW, tileH, 26);
      ctx.fillStyle = preset.cardSurface;
      ctx.fill();
      ctx.strokeStyle = preset.isLight ? 'rgba(17,20,15,0.1)' : 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = preset.textMuted;
      ctx.font = `700 21px "JetBrains Mono", monospace`;
      ctx.fillText(item.eyebrow.toUpperCase().slice(0, 22), tx + 30, ty + 48);

      ctx.fillStyle = preset.accent;
      ctx.font = `900 46px ${fontStack}`;
      ctx.fillText((item.metric || '').slice(0, 14), tx + 30, ty + 114);

      ctx.fillStyle = preset.textPrimary;
      ctx.font = `600 24px ${fontStack}`;
      const hl = wrapCanvasText(ctx, item.headline, tileW - 60, 1)[0] || '';
      ctx.fillText(hl, tx + 30, ty + 162);
    });
  } else {
    // SINGLE SLIDE SHARE CARD
    const slide = options.slide!;
    let y = format === 'story_9_16' ? 360 : 250;

    if (slide.badge && config.showPercentileBadge) {
      ctx.font = `700 24px "JetBrains Mono", monospace`;
      const badgeW = ctx.measureText(slide.badge.toUpperCase()).width + 48;
      drawRoundedRect(ctx, pad, y - 40, badgeW, 56, 28);
      ctx.fillStyle = `${preset.accent}24`;
      ctx.fill();
      ctx.strokeStyle = `${preset.accent}70`;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = preset.accent;
      ctx.fillText(slide.badge.toUpperCase(), pad + 24, y - 4);
      y += 64;
    }

    ctx.fillStyle = preset.textMuted;
    ctx.font = `700 28px "JetBrains Mono", monospace`;
    ctx.fillText(slide.eyebrow.toUpperCase(), pad, y);
    y += 72;

    if (slide.metric) {
      ctx.fillStyle = preset.accent;
      ctx.font = `900 ${format === 'story_9_16' ? 142 : 112}px ${fontStack}`;
      ctx.fillText(slide.metric, pad, y + 40);
      y += format === 'story_9_16' ? 136 : 112;
    }

    ctx.fillStyle = preset.textPrimary;
    ctx.font = `900 ${format === 'story_9_16' ? 76 : 64}px ${fontStack}`;
    const headLines = wrapCanvasText(ctx, slide.headline, contentW, 3);
    headLines.forEach((line) => {
      ctx.fillText(line, pad, y);
      y += format === 'story_9_16' ? 90 : 76;
    });

    y += 18;
    ctx.fillStyle = preset.textMuted;
    ctx.font = `500 ${format === 'story_9_16' ? 36 : 32}px ${fontStack}`;
    const subLines = wrapCanvasText(ctx, slide.subcopy, contentW, 4);
    subLines.forEach((line) => {
      ctx.fillText(line, pad, y);
      y += 48;
    });

    if (slide.chartBars && slide.chartBars.length > 0) {
      y += 38;
      const maxVal = Math.max(...slide.chartBars.map((b) => b.value), 1);
      slide.chartBars.slice(0, 4).forEach((bar) => {
        const pct = Math.max(0.08, bar.value / maxVal);
        ctx.fillStyle = preset.textPrimary;
        ctx.font = `700 26px "JetBrains Mono", monospace`;
        ctx.fillText(bar.label.slice(0, 24), pad, y);

        const valLabel = bar.displayValue || bar.value.toLocaleString('en-US');
        const valW = ctx.measureText(valLabel).width;
        ctx.fillStyle = preset.accent;
        ctx.fillText(valLabel, width - pad - valW, y);

        drawRoundedRect(ctx, pad, y + 16, contentW, 20, 10);
        ctx.fillStyle = preset.cardSurface;
        ctx.fill();

        drawRoundedRect(ctx, pad, y + 16, contentW * pct, 20, 10);
        ctx.fillStyle = preset.accent;
        ctx.fill();

        y += 74;
      });
    } else if (slide.evidence && slide.evidence.length > 0) {
      y += 32;
      slide.evidence.slice(0, 3).forEach((ev) => {
        ctx.fillStyle = preset.accent;
        ctx.font = `600 28px "JetBrains Mono", monospace`;
        const evLines = wrapCanvasText(ctx, `• ${ev}`, contentW, 2);
        evLines.forEach((l) => {
          ctx.fillText(l, pad, y);
          y += 42;
        });
      });
    }
  }

  // 4. Footer Watermark Stamp
  if (config.showQrWatermark) {
    const footerY = height - pad;
    ctx.fillStyle = `${preset.accent}35`;
    ctx.fillRect(pad, footerY - 76, contentW, 2);

    ctx.fillStyle = preset.textPrimary;
    ctx.font = `800 30px ${fontStack}`;
    ctx.fillText(config.brandName, pad, footerY - 22);

    ctx.fillStyle = preset.textMuted;
    ctx.font = `600 24px "JetBrains Mono", monospace`;
    const slugLabel = options.story.shareSlug ? `/wrapped/${options.story.shareSlug}` : 'Privacy-safe recap';
    const slugW = ctx.measureText(slugLabel).width;
    ctx.fillText(slugLabel, width - pad - slugW, footerY - 22);
  }

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1);
  });
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportWrappedStoryCsv(story: WrappedStory, filename?: string) {
  const esc = (v: string) => {
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const header = ['Slide #', 'Kind', 'Eyebrow', 'Headline', 'Metric', 'Subcopy', 'Badge', 'Evidence'];
  const rows = story.slides
    .filter((s) => !s.hidden)
    .map((s, idx) => [
      String(idx + 1),
      s.kind,
      s.eyebrow,
      s.headline,
      s.metric || '',
      s.subcopy,
      s.badge || '',
      (s.evidence || []).join(' | '),
    ]);

  const csv = [header, ...rows].map((row) => row.map(esc).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(
    blob,
    filename || `dynamicqr-wrapped-${story.periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`
  );
}

export function exportWrappedStoryJson(story: WrappedStory, filename?: string) {
  const blob = new Blob([JSON.stringify(story, null, 2)], { type: 'application/json' });
  triggerBlobDownload(
    blob,
    filename || `dynamicqr-wrapped-${story.periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`
  );
}
