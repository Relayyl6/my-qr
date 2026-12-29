import { Doc, Node, Style, Bp, BP, BREAKPOINTS } from './schema';
import { resolveStyle } from './resolve';

/**
 * Sanitizes any raw token or value to strictly prevent CSS injection.
 * Throws an error if forbidden characters or strings like semicolons,
 * braces, url(), expression(), or script tags are found.
 */
export function sanitizeCssString(val: string): string {
  if (/[;{}<>\\]|url\s*\(|expression\s*\(|@import|javascript:/i.test(val)) {
    throw new Error(`CSS Injection attempt rejected: forbidden token in "${val}"`);
  }
  return val.trim();
}

export function serializeColor(color?: string): string {
  if (!color) return 'inherit';
  const sanitized = sanitizeCssString(color);
  if (/^#[0-9a-fA-F]{6}$/.test(sanitized)) {
    return sanitized;
  }
  if (/^(bg|fg|accent|muted|surface|border|onAccent)$/.test(sanitized)) {
    return `var(--c-${sanitized})`;
  }
  throw new Error(`Invalid color token: "${color}"`);
}

export function serializeSize(size: any, prop: 'width' | 'height' | 'min-width' | 'max-width' | 'min-height'): string[] {
  if (!size) return [];
  if (size === 'fill') {
    if (prop === 'width') return ['width:100%', 'min-width:0'];
    if (prop === 'height') return ['height:100%'];
    return [`${prop}:100%`];
  }
  if (size === 'hug') {
    if (prop === 'width') return ['width:fit-content', 'max-width:fit-content', 'flex:0 0 auto'];
    if (prop === 'height') return ['height:fit-content', 'max-height:fit-content', 'flex:0 0 auto'];
    return [`${prop}:fit-content`];
  }
  if (size === 'auto') {
    return [`${prop}:auto`];
  }
  if (typeof size === 'object' && size.u && typeof size.v === 'number') {
    const v = Number(size.v);
    if (!Number.isFinite(v)) return [];
    if (size.u === 'px') {
      if (prop === 'width') {
        // Avoid setting `flex: 0 0 ${v}px` because in column-flex parents flex-basis controls vertical height.
        return [`width:${v}px`, `max-width:100%`, `min-width:0`];
      }
      if (prop === 'height') {
        return [`min-height:${v}px`, `flex-shrink:0`];
      }
      return [`${prop}:${v}px`];
    }
    if (size.u === '%') {
      if (prop === 'width') {
        return [`width:${v}%`, `max-width:100%`, `min-width:0`];
      }
      return [`${prop}:${v}%`];
    }
  }
  return [];
}

/**
 * Serializes individual style declarations into a list of CSS rules "key:value".
 */
export function serializeStyleDeclarations(style: Style): Record<string, string> {
  const decls: Record<string, string> = {};

  if (style.display) {
    decls['display'] = sanitizeCssString(style.display);
  }
  if (style.direction) {
    decls['flex-direction'] = style.direction === 'column' ? 'column' : 'row';
  }
  if (style.wrap !== undefined) {
    decls['flex-wrap'] = style.wrap ? 'wrap' : 'nowrap';
  }
  if (style.align) {
    const map: Record<string, string> = {
      start: 'flex-start',
      center: 'center',
      end: 'flex-end',
      stretch: 'stretch',
    };
    decls['align-items'] = map[style.align] || style.align;
  }
  if (style.alignSelf) {
    const map: Record<string, string> = {
      auto: 'auto',
      start: 'flex-start',
      center: 'center',
      end: 'flex-end',
      stretch: 'stretch',
    };
    decls['align-self'] = map[style.alignSelf] || style.alignSelf;
    // Also support block/flex horizontal shifting when width is narrowed inside column containers
    if (style.alignSelf === 'end' && !style.margin) {
      decls['margin-left'] = 'auto';
      decls['margin-right'] = '0px';
    } else if (style.alignSelf === 'center' && !style.margin) {
      decls['margin-left'] = 'auto';
      decls['margin-right'] = 'auto';
    } else if (style.alignSelf === 'start' && !style.margin) {
      decls['margin-left'] = '0px';
      decls['margin-right'] = 'auto';
    }
  }
  if (style.flexGrow !== undefined) {
    const fg = Math.max(0, Math.min(4, Number(style.flexGrow)));
    decls['flex-grow'] = `${fg}`;
    if (fg > 0 && (!style.width || style.width === 'fill')) {
      decls['flex-basis'] = '0%';
      decls['width'] = 'auto';
      decls['min-width'] = '0';
      decls['max-width'] = '100%';
    }
  }
  if (style.justify) {
    const map: Record<string, string> = {
      start: 'flex-start',
      center: 'center',
      end: 'flex-end',
      between: 'space-between',
    };
    decls['justify-content'] = map[style.justify] || style.justify;
  }
  if (style.gap !== undefined) {
    decls['gap'] = `${Number(style.gap)}px`;
  }
  if (style.columns !== undefined) {
    const c = Math.max(1, Math.min(6, Math.floor(Number(style.columns))));
    decls['grid-template-columns'] = `repeat(${c},minmax(0,1fr))`;
  }

  // Box dimensions (skip width:100% when flexGrow > 0 so side-by-side row children share space cleanly)
  const hasActiveFlexGrow = style.flexGrow !== undefined && Number(style.flexGrow) > 0;
  for (const item of serializeSize(hasActiveFlexGrow && style.width === 'fill' ? undefined : style.width, 'width')) {
    const [k, v] = item.split(':');
    decls[k] = v;
  }
  for (const item of serializeSize(style.height, 'height')) {
    const [k, v] = item.split(':');
    decls[k] = v;
  }
  for (const item of serializeSize(style.minWidth, 'min-width')) {
    const [k, v] = item.split(':');
    decls[k] = v;
  }
  for (const item of serializeSize(style.maxWidth, 'max-width')) {
    const [k, v] = item.split(':');
    decls[k] = v;
  }
  for (const item of serializeSize(style.minHeight, 'min-height')) {
    const [k, v] = item.split(':');
    decls[k] = v;
  }

  if (style.padding) {
    decls['padding'] = `${style.padding[0]}px ${style.padding[1]}px ${style.padding[2]}px ${style.padding[3]}px`;
  }
  if (style.margin) {
    decls['margin'] = `${style.margin[0]}px ${style.margin[1]}px ${style.margin[2]}px ${style.margin[3]}px`;
  }
  if (style.aspectRatio && style.aspectRatio !== 'auto') {
    decls['aspect-ratio'] = sanitizeCssString(style.aspectRatio.replace('/', ' / '));
  }
  if (style.overflow) {
    decls['overflow'] = sanitizeCssString(style.overflow);
  }

  // Positioning — only emit left/top/z-index when element is actually absolute/free-positioned
  const isAbsPositioned =
    style.position === 'absolute' ||
    (style.position !== 'static' && (style.x !== undefined || style.y !== undefined));
  if (style.position) {
    decls['position'] = style.position === 'absolute' ? 'absolute' : 'static';
  } else if (style.x !== undefined || style.y !== undefined) {
    decls['position'] = 'absolute';
  }
  if (isAbsPositioned && style.x !== undefined) {
    decls['left'] = `${Number(style.x)}px`;
  }
  if (isAbsPositioned && style.y !== undefined) {
    decls['top'] = `${Number(style.y)}px`;
  }
  if (style.zIndex !== undefined) {
    decls['z-index'] = `${Number(style.zIndex)}`;
  } else if (isAbsPositioned) {
    decls['z-index'] = '10';
  }
  const transforms: string[] = [];
  if (style.translateX !== undefined && style.translateX !== 0) {
    transforms.push(`translateX(${Number(style.translateX)}px)`);
  }
  if (style.translateY !== undefined && style.translateY !== 0) {
    transforms.push(`translateY(${Number(style.translateY)}px)`);
  }
  if (style.rotate !== undefined && style.rotate !== 0) {
    transforms.push(`rotate(${Number(style.rotate)}deg)`);
  }
  if (style.scale !== undefined && style.scale !== 1) {
    transforms.push(`scale(${Number(style.scale)})`);
  }
  if (transforms.length > 0) {
    decls['transform'] = transforms.join(' ');
  }

  // Look
  if (style.bg) {
    decls['background-color'] = serializeColor(style.bg);
  }
  if (style.backdropBlur !== undefined && style.backdropBlur > 0) {
    decls['backdrop-filter'] = `blur(${Number(style.backdropBlur)}px)`;
    decls['-webkit-backdrop-filter'] = `blur(${Number(style.backdropBlur)}px)`;
  }
  if (style.radius !== undefined) {
    decls['border-radius'] = `${Number(style.radius)}px`;
  }
  if (style.border) {
    const bStyle = style.borderStyle || 'solid';
    decls['border'] = `${Number(style.border.w)}px ${bStyle} ${serializeColor(style.border.color)}`;
  } else if (style.borderStyle) {
    decls['border-style'] = sanitizeCssString(style.borderStyle);
  }
  if (style.shadow && style.shadow !== 'none') {
    const shadows: Record<string, string> = {
      sm: '0 1px 2px 0 rgba(0,0,0,0.05)',
      md: '0 4px 6px -1px rgba(0,0,0,0.1),0 2px 4px -2px rgba(0,0,0,0.1)',
      lg: '0 10px 15px -3px rgba(0,0,0,0.1),0 4px 6px -4px rgba(0,0,0,0.1)',
    };
    decls['box-shadow'] = shadows[style.shadow] || 'none';
  }
  if (style.opacity !== undefined) {
    decls['opacity'] = `${Number(style.opacity)}`;
  }

  // Typography
  if (style.fontFamily) {
    const fontVars: Record<string, string> = {
      body: 'var(--f-body,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif)',
      display: 'var(--f-display,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif)',
      mono: 'var(--f-mono,ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace)',
    };
    decls['font-family'] = fontVars[style.fontFamily] || fontVars.body;
  }
  if (style.fontSize !== undefined) {
    decls['font-size'] = `${Number(style.fontSize)}px`;
  }
  if (style.fontWeight !== undefined) {
    decls['font-weight'] = `${Number(style.fontWeight)}`;
  }
  if (style.lineHeight !== undefined) {
    decls['line-height'] = `${Number(style.lineHeight)}`;
  }
  if (style.letterSpacing !== undefined) {
    decls['letter-spacing'] = `${Number(style.letterSpacing)}em`;
  }
  if (style.textAlign) {
    decls['text-align'] = sanitizeCssString(style.textAlign);
  }
  if (style.color) {
    decls['color'] = serializeColor(style.color);
  }
  if (style.textTransform && style.textTransform !== 'none') {
    decls['text-transform'] = sanitizeCssString(style.textTransform);
  }
  if (style.objectFit) {
    decls['object-fit'] = sanitizeCssString(style.objectFit);
  }

  return decls;
}

/**
 * Emits CSS variables block for document theme tokens.
 */
export function compileThemeVariables(doc: Doc): string {
  const { colors, fonts, radius, spacingUnit } = doc.tokens;
  return `:root {
  --c-bg: ${serializeColor(colors.bg)};
  --c-fg: ${serializeColor(colors.fg)};
  --c-accent: ${serializeColor(colors.accent)};
  --c-muted: ${serializeColor(colors.muted)};
  --c-surface: ${serializeColor(colors.surface)};
  --c-border: ${serializeColor(colors.border)};
  --c-onAccent: ${serializeColor(colors.onAccent)};
  --f-body: ${sanitizeCssString(fonts.body)};
  --f-display: ${sanitizeCssString(fonts.display)};
  --f-mono: ${sanitizeCssString(fonts.mono)};
  --r-unit: ${Number(radius)}px;
  --s-unit: ${Number(spacingUnit)}px;
}`;
}

/**
 * Compiles a Doc's nodes into minimal, deduplicated CSS with media queries.
 */
export function compileDocumentCss(doc: Doc): string {
  const rulesByBp: Record<Bp, string[]> = {
    mobile: [],
    tablet: [],
    desktop: [],
  };

  const themeVars = compileThemeVariables(doc);

  for (const node of Object.values(doc.nodes)) {
    const className = `.n_${node.id}`;

    // Compute resolved styles for each breakpoint
    const mobileStyle = resolveStyle(node, 'mobile');
    const tabletStyle = resolveStyle(node, 'tablet');
    const desktopStyle = resolveStyle(node, 'desktop');

    const mobileDecls = serializeStyleDeclarations(mobileStyle);
    const tabletDecls = serializeStyleDeclarations(tabletStyle);
    const desktopDecls = serializeStyleDeclarations(desktopStyle);

    // Visibility handling — restore intrinsic display (`grid`, `flex`, or `block`)
    const intrinsicDisplay =
      node.type === 'grid'
        ? 'grid'
        : node.type === 'section' || node.type === 'stack' || node.type === 'card'
        ? 'flex'
        : 'block';
    if (node.hidden?.mobile) {
      mobileDecls['display'] = 'none';
    }
    if (node.hidden?.tablet) {
      tabletDecls['display'] = 'none';
    } else if (node.hidden?.mobile && !node.hidden?.tablet) {
      tabletDecls['display'] = mobileStyle.display || intrinsicDisplay;
    }
    if (node.hidden?.desktop) {
      desktopDecls['display'] = 'none';
    } else if (node.hidden?.tablet && !node.hidden?.desktop) {
      desktopDecls['display'] = tabletStyle.display || mobileStyle.display || intrinsicDisplay;
    }

    // Auto-center sections when max-width applies
    if (node.type === 'section') {
      if (!mobileDecls['margin'] && !mobileDecls['margin-left']) {
        mobileDecls['margin-left'] = 'auto';
        mobileDecls['margin-right'] = 'auto';
      }
    }

    // Ensure direct children of flex rows can shrink cleanly without overflowing the canvas
    if (node.type === 'stack' && mobileStyle.direction === 'row') {
      rulesByBp.mobile.push(`${className}>*{min-width:0;box-sizing:border-box}`);
    }

    // Ensure containers establish a positioning context for absolute/freely positioned children
    if (['section', 'card', 'stack', 'grid', 'free'].includes(node.type)) {
      if (!mobileDecls['position']) {
        mobileDecls['position'] = 'relative';
      }
    }

    // 1. Mobile rules
    const mobileEntries = Object.entries(mobileDecls);
    if (mobileEntries.length > 0) {
      rulesByBp.mobile.push(
        `${className}{${mobileEntries.map(([k, v]) => `${k}:${v}`).join(';')}}`
      );
    }

    // 2. Tablet rules (Diff only against mobile)
    const tabletDiffEntries: [string, string][] = [];
    for (const [k, v] of Object.entries(tabletDecls)) {
      if (mobileDecls[k] !== v) {
        tabletDiffEntries.push([k, v]);
      }
    }
    if (tabletDiffEntries.length > 0) {
      rulesByBp.tablet.push(
        `${className}{${tabletDiffEntries.map(([k, v]) => `${k}:${v}`).join(';')}}`
      );
    }

    // 3. Desktop rules (Diff only against tablet)
    const desktopDiffEntries: [string, string][] = [];
    for (const [k, v] of Object.entries(desktopDecls)) {
      if (tabletDecls[k] !== v) {
        desktopDiffEntries.push([k, v]);
      }
    }
    if (desktopDiffEntries.length > 0) {
      rulesByBp.desktop.push(
        `${className}{${desktopDiffEntries.map(([k, v]) => `${k}:${v}`).join(';')}}`
      );
    }

    // 4. Atomic subpart rules (.n_<id> [data-subpart="<part>"])
    if (node.subpartStyles) {
      for (const [partKey, bpMap] of Object.entries(node.subpartStyles)) {
        if (!/^[a-zA-Z0-9_-]{1,32}$/.test(partKey) || !bpMap) continue;
        const selector = `${className} [data-subpart="${partKey}"]`;
        const mStyle = bpMap.mobile || {};
        const tStyle = { ...mStyle, ...(bpMap.tablet || {}) };
        const dStyle = { ...tStyle, ...(bpMap.desktop || {}) };

        const mDecls = serializeStyleDeclarations(mStyle);
        const tDecls = serializeStyleDeclarations(tStyle);
        const dDecls = serializeStyleDeclarations(dStyle);

        // When explicit width/height/flexGrow is set on a subpart, override default flex sizing cleanly
        for (const [st, dc] of [
          [mStyle, mDecls],
          [tStyle, tDecls],
          [dStyle, dDecls],
        ] as const) {
          if (st.width !== undefined && st.width !== 'fill' && st.width !== 'auto') {
            dc['flex'] = '0 0 auto';
            dc['box-sizing'] = 'border-box';
          }
          if (dc['transform'] && !dc['display']) {
            dc['display'] = 'inline-block';
          }
          if ((dc['width'] || dc['height'] || dc['min-height'] || dc['padding']) && !dc['display']) {
            dc['display'] = 'inline-block';
          }
          if (st.alignSelf === 'end' && !st.margin) {
            dc['margin-left'] = 'auto';
            dc['margin-right'] = '0px';
          } else if (st.alignSelf === 'center' && !st.margin) {
            dc['margin-left'] = 'auto';
            dc['margin-right'] = 'auto';
          } else if (st.alignSelf === 'start' && !st.margin) {
            dc['margin-left'] = '0px';
            dc['margin-right'] = 'auto';
          }
        }

        const mEntries = Object.entries(mDecls);
        if (mEntries.length > 0) {
          rulesByBp.mobile.push(
            `${selector}{${mEntries.map(([k, v]) => `${k}:${v}`).join(';')}}`
          );
        }
        const tDiff = Object.entries(tDecls).filter(([k, v]) => mDecls[k] !== v);
        if (tDiff.length > 0) {
          rulesByBp.tablet.push(
            `${selector}{${tDiff.map(([k, v]) => `${k}:${v}`).join(';')}}`
          );
        }
        const dDiff = Object.entries(dDecls).filter(([k, v]) => tDecls[k] !== v);
        if (dDiff.length > 0) {
          rulesByBp.desktop.push(
            `${selector}{${dDiff.map(([k, v]) => `${k}:${v}`).join(';')}}`
          );
        }
      }
    }
  }

  // Low-specificity base defaults for composite node subparts so user overrides always win cleanly
  const subpartDefaultsCss = `
[data-dqr-type="linkRow"]{display:flex;align-items:center;justify-content:space-between;text-decoration:none;color:inherit;box-sizing:border-box}
[data-dqr-type="linkRow"] [data-subpart="label"]{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
[data-dqr-type="linkRow"] [data-subpart="subtitle"]{font-size:12px;opacity:.7;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
[data-dqr-type="linkRow"] [data-subpart="icon"]{display:inline-flex;align-items:center;flex-shrink:0}
[data-dqr-type="priceItem"]{max-width:100%;min-width:0;box-sizing:border-box}
[data-dqr-type="priceItem"] [data-subpart="name"]{font-weight:700;font-size:14.5px;overflow-wrap:break-word;flex:1 1 120px;min-width:0;box-sizing:border-box}
[data-dqr-type="priceItem"] [data-subpart="price"]{font-weight:600;font-size:13px;padding:2px 8px;border-radius:6px;background:rgba(255,255,255,.12);white-space:nowrap;flex-shrink:0;max-width:100%;box-sizing:border-box}
[data-dqr-type="priceItem"] [data-subpart="desc"]{font-size:12.5px;opacity:.75;line-height:1.6;margin:4px 0 0 0;overflow-wrap:break-word;box-sizing:border-box}
[data-dqr-type="testimonial"] [data-subpart="stars"]{color:var(--c-accent);font-size:14px;letter-spacing:2px;display:inline-block;width:fit-content}
[data-dqr-type="testimonial"] [data-subpart="quote"]{font-size:14px;line-height:1.6;margin:0;font-style:italic}
[data-dqr-type="testimonial"] [data-subpart="name"]{font-size:13px;font-weight:700;display:inline-block;width:fit-content}
[data-dqr-type="testimonial"] [data-subpart="role"]{font-size:11.5px;opacity:.65;display:inline-block;width:fit-content}
[data-dqr-type="qr"] [data-subpart="matrix"]{width:96px;height:96px;border-radius:8px;border:2px dashed #11140F;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;font-family:monospace}
[data-dqr-type="qr"] [data-subpart="label"]{font-size:10px;opacity:.65;font-family:monospace}
[data-dqr-type="footer"] [data-subpart="text"]{display:inline-block}
`.trim();

  const output: string[] = [themeVars, subpartDefaultsCss];

  if (rulesByBp.mobile.length > 0) {
    output.push(rulesByBp.mobile.join('\n'));
  }
  if (rulesByBp.tablet.length > 0) {
    output.push(
      `@media (min-width: ${BREAKPOINTS.tablet.minWidth}px) {\n${rulesByBp.tablet.join('\n')}\n}`
    );
  }
  if (rulesByBp.desktop.length > 0) {
    output.push(
      `@media (min-width: ${BREAKPOINTS.desktop.minWidth}px) {\n${rulesByBp.desktop.join('\n')}\n}`
    );
  }

  return output.join('\n\n');
}
