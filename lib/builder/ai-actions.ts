'use server';

import {
  Doc,
  Node,
  NodeType,
  Bp,
  PALETTE_KEYS,
  PaletteTokenKey,
  Style,
  StyleSchema,
  canContain,
  NODE_TYPES,
} from './schema';
import { applyAiOperations } from './ops';
import { getAIProvider } from '@/lib/ai/provider';
import { getCurrentUser } from '@/lib/auth';
import { assertFeatureAccess } from '@/lib/ai/flags';
import { PALETTES } from '@/lib/page/config';
import { Page } from '@/lib/page/schema';
import { migrateV2 } from './migrate-v2';

interface CopilotInput {
  prompt: string;
  doc: Doc;
  selectedId?: string | null;
  bp?: Bp;
  destinationUrl?: string;
}

export interface CopilotOutput {
  success: boolean;
  doc: Doc;
  summary: string;
  appliedCount?: number;
}

const VALID_COLORS = /^(bg|fg|accent|muted|surface|border|onAccent|#[0-9a-fA-F]{6})$/;

function sanitizeColor(val: unknown, fallback: string): string {
  if (typeof val === 'string' && VALID_COLORS.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

function sanitizeStyle(raw: unknown): Style {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const cleaned: Record<string, unknown> = {};

  const parsed = StyleSchema.safeParse(obj);
  if (parsed.success) return parsed.data;

  // Key-by-key graceful salvage so one unsupported field doesn't drop the whole node style
  for (const [k, v] of Object.entries(obj)) {
    const single = StyleSchema.safeParse({ [k]: v });
    if (single.success) {
      cleaned[k] = (single.data as Record<string, unknown>)[k];
    }
  }
  return cleaned as Style;
}

interface RawArchNode {
  type?: string;
  name?: string;
  props?: Record<string, unknown>;
  style?: {
    mobile?: unknown;
    tablet?: unknown;
    desktop?: unknown;
  };
  children?: RawArchNode[];
}

function buildV3DocFromArchitecture(
  arch: {
    theme?: {
      palette?: string;
      colors?: Record<string, string>;
      fonts?: { body?: string; display?: string; mono?: string };
      radius?: number;
      spacingUnit?: number;
    };
    meta?: { title?: string; description?: string };
    sections?: RawArchNode[];
  },
  targetUrl: string,
  baseDoc?: Doc
): Doc | null {
  if (!Array.isArray(arch.sections) || arch.sections.length === 0) {
    return null;
  }

  const rawPalette = arch.theme?.palette;
  const paletteKey: PaletteTokenKey = PALETTE_KEYS.includes(rawPalette as PaletteTokenKey)
    ? (rawPalette as PaletteTokenKey)
    : 'custom';

  const basePreset =
    paletteKey !== 'custom' && PALETTES[paletteKey as keyof typeof PALETTES]
      ? PALETTES[paletteKey as keyof typeof PALETTES]
      : PALETTES.ink;

  const customColors = arch.theme?.colors || {};
  const colors: Doc['tokens']['colors'] = {
    bg: sanitizeColor(customColors.bg, basePreset.bg),
    fg: sanitizeColor(customColors.fg, basePreset.fg),
    accent: sanitizeColor(customColors.accent, basePreset.accent),
    surface: sanitizeColor(customColors.surface, basePreset.cardBg),
    border: sanitizeColor(customColors.border, basePreset.border),
    muted: sanitizeColor(customColors.muted, '#94A3B8'),
    onAccent: sanitizeColor(customColors.onAccent, paletteKey === 'ink' ? '#0F172A' : '#FFFFFF'),
  };

  const fonts: Doc['tokens']['fonts'] = {
    body: arch.theme?.fonts?.body?.slice(0, 80) || baseDoc?.tokens?.fonts?.body || 'Inter, system-ui, sans-serif',
    display: arch.theme?.fonts?.display?.slice(0, 80) || baseDoc?.tokens?.fonts?.display || 'Playfair Display, Georgia, serif',
    mono: arch.theme?.fonts?.mono?.slice(0, 80) || baseDoc?.tokens?.fonts?.mono || 'JetBrains Mono, monospace',
  };

  const nodes: Record<string, Node> = {};
  const rootId = 'root_page';
  const rootChildren: string[] = [];
  let hasPrimaryDestinationBtn = false;

  const genId = (type: string) =>
    `${type.slice(0, 3)}_${Math.random().toString(36).substring(2, 8)}`;

  const hydrateNode = (
    raw: RawArchNode,
    parentId: string,
    parentType: string
  ): string | null => {
    if (Object.keys(nodes).length >= 145) return null;
    const nodeType = NODE_TYPES.includes(raw.type as NodeType) ? (raw.type as NodeType) : null;
    if (!nodeType) return null;
    if (!canContain(parentType, nodeType)) return null;

    const id = genId(nodeType);
    const mobileStyle = sanitizeStyle(raw.style?.mobile);
    const tabletStyle = raw.style?.tablet ? sanitizeStyle(raw.style.tablet) : undefined;
    const desktopStyle = raw.style?.desktop ? sanitizeStyle(raw.style.desktop) : undefined;

    // Ensure readable defaults per node type if omitted
    if (nodeType === 'section' && !mobileStyle.display) {
      mobileStyle.display = 'flex';
      mobileStyle.direction = mobileStyle.direction || 'column';
      mobileStyle.width = mobileStyle.width || 'fill';
      mobileStyle.padding = mobileStyle.padding || [28, 18, 28, 18];
      mobileStyle.gap = mobileStyle.gap ?? 16;
    }
    if ((nodeType === 'stack' || nodeType === 'card') && !mobileStyle.display) {
      mobileStyle.display = 'flex';
      mobileStyle.direction = mobileStyle.direction || 'column';
      mobileStyle.width = mobileStyle.width || 'fill';
      mobileStyle.gap = mobileStyle.gap ?? 10;
    }
    if (nodeType === 'grid' && !mobileStyle.display) {
      mobileStyle.display = 'grid';
      mobileStyle.columns = mobileStyle.columns || 1;
      mobileStyle.width = mobileStyle.width || 'fill';
      mobileStyle.gap = mobileStyle.gap ?? 12;
    }

    const safeProps: Record<string, unknown> = { ...(raw.props || {}) };
    if (nodeType === 'button') {
      if (!safeProps.label || typeof safeProps.label !== 'string') {
        safeProps.label = 'Get Started';
      }
      if (!hasPrimaryDestinationBtn || safeProps.bind === 'destination') {
        safeProps.bind = 'destination';
        hasPrimaryDestinationBtn = true;
      } else if (typeof safeProps.bind !== 'string' || !/^https?:\/\//i.test(safeProps.bind)) {
        safeProps.bind = 'destination';
      }
      if (!mobileStyle.bg) mobileStyle.bg = 'accent';
      if (!mobileStyle.color) mobileStyle.color = 'onAccent';
      if (mobileStyle.radius === undefined) mobileStyle.radius = arch.theme?.radius ?? 14;
      if (!mobileStyle.padding) mobileStyle.padding = [14, 22, 14, 22];
      if (!mobileStyle.display) {
        mobileStyle.display = 'flex';
        mobileStyle.align = 'center';
        mobileStyle.justify = 'center';
      }
    }

    const node: Node = {
      id,
      type: nodeType,
      name: (raw.name || nodeType).slice(0, 60),
      parent: parentId,
      children: [],
      locked: nodeType === 'button' && safeProps.bind === 'destination',
      style: {
        mobile: mobileStyle,
        ...(tabletStyle && Object.keys(tabletStyle).length > 0 ? { tablet: tabletStyle } : {}),
        ...(desktopStyle && Object.keys(desktopStyle).length > 0 ? { desktop: desktopStyle } : {}),
      },
      props: safeProps,
    };

    nodes[id] = node;

    if (Array.isArray(raw.children)) {
      for (const childRaw of raw.children) {
        const childId = hydrateNode(childRaw, id, nodeType);
        if (childId) node.children.push(childId);
      }
    }

    return id;
  };

  for (const rawSection of arch.sections) {
    // Allow top-level items to be wrapped automatically in a section if AI omitted outer section wrapper
    const wrapped: RawArchNode =
      rawSection.type === 'section'
        ? rawSection
        : {
            type: 'section',
            name: rawSection.name || 'Section',
            style: { mobile: { display: 'flex', direction: 'column', width: 'fill', padding: [24, 18, 24, 18], gap: 14 } },
            children: [rawSection],
          };

    const secId = hydrateNode(wrapped, rootId, 'root');
    if (secId) rootChildren.push(secId);
  }

  if (rootChildren.length === 0) return null;

  // Root container node (`root_page` is section-containing root stack)
  nodes[rootId] = {
    id: rootId,
    type: 'stack',
    name: 'Page Root',
    parent: null,
    children: rootChildren,
    locked: true,
    style: {
      mobile: {
        display: 'flex',
        direction: 'column',
        align: 'center',
        width: 'fill',
        bg: 'bg',
        color: 'fg',
        minHeight: { u: 'px', v: 780 },
      },
    },
    props: {},
  };

  return {
    schemaVersion: 3,
    root: rootId,
    nodes,
    destination: {
      url: targetUrl.startsWith('https://') || targetUrl.startsWith('http://') ? targetUrl : `https://${targetUrl}`,
    },
    tokens: {
      palette: paletteKey,
      colors,
      fonts,
      radius: typeof arch.theme?.radius === 'number' ? arch.theme.radius : 14,
      spacingUnit: typeof arch.theme?.spacingUnit === 'number' ? arch.theme.spacingUnit : 8,
    },
    meta: {
      title: arch.meta?.title?.slice(0, 70) || baseDoc?.meta?.title || 'DynamicQR Page',
      description: arch.meta?.description?.slice(0, 160) || baseDoc?.meta?.description || 'Interactive mobile page powered by DynamicQR',
    },
  };
}

/**
 * Figma-grade AI Visual Design Copilot for DynamicQR Builder
 * Executes surgical mutations (updateProps, setStyle, setTheme, addNode, applyPalette)
 * or complete multi-section bespoke V3 AST page architecture.
 */
export async function runBuilderAICopilotAction({
  prompt,
  doc,
  selectedId,
  bp = 'mobile',
  destinationUrl,
}: CopilotInput): Promise<CopilotOutput> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Authentication required to use the AI design copilot.');
  }

  const access = await assertFeatureAccess(user.id, 'landing-page-builder');
  if (!access.allowed) {
    throw new Error(access.reason || 'AI Mobile Landing Pages require an active subscription.');
  }

  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) {
    throw new Error('Please enter a design prompt or command.');
  }

  const targetUrl = doc?.destination?.url || destinationUrl || 'https://dynamicqr.io';
  const provider = getAIProvider();

  // Extract structured node tree summary for full surgical precision
  const currentNodesSummary: Array<{
    id: string;
    type: string;
    name?: string;
    parent?: string | null;
    children?: string[];
    text?: string;
    locked?: boolean;
  }> = [];
  if (doc?.nodes) {
    for (const [id, node] of Object.entries(doc.nodes)) {
      const textProp =
        (node.props?.text as string) ||
        (node.props?.label as string) ||
        (node.props?.name as string) ||
        (node.props?.quote as string) ||
        '';
      currentNodesSummary.push({
        id,
        type: node.type,
        name: node.name,
        parent: node.parent,
        children: node.children?.slice(0, 10),
        text: textProp ? textProp.slice(0, 50) : undefined,
        ...(node.locked ? { locked: true } : {}),
      });
    }
  }

  const selectedNode = selectedId && doc?.nodes?.[selectedId] ? doc.nodes[selectedId] : null;
  const firstSection =
    doc?.nodes?.[doc.root]?.children?.find((cid) => doc.nodes[cid]?.type === 'section') ||
    Object.values(doc?.nodes || {}).find((n) => n.type === 'section')?.id ||
    doc?.root ||
    'root_page';

  const systemPrompt = `You are a Figma-grade AI Design Architect operating inside a live V3 Visual Web Builder.
You do NOT output boring boilerplate. You craft bespoke typography, rich color palettes, responsive multi-column desktop/tablet/mobile grids, cards, badges, accordions, testimonials, hero sections, pricing tables, and interactive link rows.

CURRENT DOCUMENT STATE:
- doc.root: "${doc?.root || 'root_page'}" (Primary section ID: "${firstSection}")
- Active Breakpoint: "${bp}"
- Current Tokens: palette="${doc?.tokens?.palette}", colors=${JSON.stringify(doc?.tokens?.colors || {})}, fonts=${JSON.stringify(doc?.tokens?.fonts || {})}
- Selected Node: ${selectedNode ? JSON.stringify({ id: selectedNode.id, type: selectedNode.type, name: selectedNode.name, parent: selectedNode.parent, props: selectedNode.props, style: selectedNode.style }) : 'None (Whole page canvas)'}
- Locked Destination URL: "${targetUrl}"

NODE TYPES & PROPS REFERENCE:
Containers:
- "section": {} (root contains sections; sections can contain stack/grid/card/free/headings/buttons/etc.)
- "stack": {} (vertical or horizontal flex via style.mobile.direction: "column"|"row", gap, align, justify)
- "grid": {} (CSS grid via style.mobile.columns: 1, style.tablet.columns: 2, style.desktop.columns: 3, gap)
- "card": {} (surface container: bg: "surface" or "#...", border: { w: 1, color: "border" }, radius: 16, padding: [18,18,18,18], shadow: "sm"|"md")
Content Nodes:
- "badge": { "text": "EYEBROW TAG" }
- "heading": { "text": "Bold Headline", "level": 1 | 2 | 3 } (use fontFamily: "display" on hero titles for editorial contrast)
- "text": { "text": "Supporting paragraph copy..." }
- "button": { "label": "Primary CTA", "variant": "primary"|"secondary"|"ghost", "bind": "destination" }
- "linkRow": { "label": "Link Title", "subtitle": "Short note", "href": "https://..." }
- "priceItem": { "name": "Tier or Item Name", "price": "$49", "desc": "Clear benefit summary" }
- "testimonial": { "quote": "Real-sounding customer review...", "name": "Full Name", "role": "Role / Company" }
- "accordion": { "items": [{ "question": "FAQ question?", "answer": "Clear helpful answer." }] }
- "social": { "links": [{ "network": "instagram"|"twitter"|"linkedin"|"youtube"|"tiktok"|"github", "handle": "@handle" }] }
- "contact": { "phone": "...", "email": "...", "whatsapp": "...", "address": "..." }
- "divider": {} | "spacer": { "height": 24 } | "qr": {}

STYLE VOCABULARY (Valid Style keys inside mobile/tablet/desktop):
display: "flex"|"grid"|"block", direction: "row"|"column", wrap: boolean, align: "start"|"center"|"end"|"stretch", justify: "start"|"center"|"end"|"between", gap: number, columns: 1..6,
width: "fill"|"hug"|{"u":"px","v":N}, maxWidth: {"u":"px","v":N}, padding: [t,r,b,l],
bg: "bg"|"fg"|"accent"|"surface"|"border"|"#RRGGBB", color: "bg"|"fg"|"accent"|"muted"|"onAccent"|"#RRGGBB",
radius: number, border: {"w":1..4,"color":"border"|"#RRGGBB"}, shadow: "none"|"sm"|"md"|"lg",
fontFamily: "body"|"display"|"mono", fontSize: 10..72, fontWeight: 400|500|600|700|800, lineHeight: 1..2, letterSpacing: -0.02..0.2, textAlign: "left"|"center"|"right", textTransform: "none"|"uppercase".

CHOOSE BETWEEN TWO RESPONSE MODES:

MODE 1 ("mode": "ops") — Use for modifying existing pages, changing themes/colors/fonts, restyling elements, rewriting copy, deleting, or ADDING sections/elements cleanly onto the existing page!
You CAN create nested cards/grids by giving new containers a temporary "id" (e.g. "tmp_sec_pricing", "tmp_grid_1") and setting "parent": "tmp_sec_pricing" on subsequent ops! Note: root ("${doc?.root}") can ONLY contain "section" children (if adding sections, set "parent": "${doc?.root}"; if adding headings/cards/buttons directly to the page, add into "${firstSection}" or a container ID from Current Nodes).
{
  "mode": "ops",
  "summary": "Clear 1-sentence summary of changes",
  "ops": [
    { "op": "setTheme", "palette": "custom", "colors": { "bg": "#0A0B0E", "fg": "#F8FAFC", "accent": "#10B981", "surface": "#131720", "border": "#262B38", "muted": "#94A3B8", "onAccent": "#04120B" }, "fonts": { "display": "Playfair Display, serif", "body": "Inter, sans-serif" }, "radius": 18 },
    { "op": "updateProps", "id": "hd_title", "props": { "text": "Crafted for Night Owls" } },
    { "op": "setStyle", "id": "hd_title", "bp": "${bp}", "style": { "fontFamily": "display", "fontSize": 36, "color": "accent" } },
    { "op": "addNode", "parent": "${doc?.root}", "node": { "id": "tmp_sec_1", "type": "section", "name": "Pricing Tier Section", "style": { "mobile": { "display": "flex", "direction": "column", "width": "fill", "padding": [28, 18, 28, 18], "gap": 16 } } } },
    { "op": "addNode", "parent": "tmp_sec_1", "node": { "type": "heading", "name": "Pricing Heading", "props": { "text": "Simple Plans", "level": 2 }, "style": { "mobile": { "fontSize": 26, "fontWeight": 700, "textAlign": "center" } } } }
  ]
}

MODE 2 ("mode": "architecture") — Use whenever the user asks to BUILD, DESIGN, CREATE, or REDESIGN a complete page / brand / business showcase from scratch!
Instead of a rigid template, invent a rich multi-section V3 layout tailored to their exact prompt (custom colors, custom display/body fonts, tailored hero layout, 2-or-3-column feature/product/menu grids with cards, testimonials or FAQ accordions, link rows, contact hub, and locked destination CTA button)!
{
  "mode": "architecture",
  "summary": "Architected bespoke [Theme/Industry] experience",
  "theme": {
    "palette": "custom",
    "colors": { "bg": "#...", "fg": "#...", "accent": "#...", "surface": "#...", "border": "#...", "muted": "#...", "onAccent": "#..." },
    "fonts": { "display": "...", "body": "...", "mono": "..." },
    "radius": 16
  },
  "meta": { "title": "Page Title", "description": "Short meta description" },
  "sections": [
    {
      "type": "section",
      "name": "Hero Banner",
      "style": { "mobile": { "display": "flex", "direction": "column", "align": "center", "width": "fill", "padding": [40, 20, 32, 20], "gap": 14 } },
      "children": [
        { "type": "badge", "props": { "text": "CURATED ROASTERY" }, "style": { "mobile": { "fontSize": 11, "fontWeight": 700, "color": "accent", "textTransform": "uppercase", "letterSpacing": 0.14 } } },
        { "type": "heading", "props": { "text": "Single-Origin Morning Rituals", "level": 1 }, "style": { "mobile": { "fontFamily": "display", "fontSize": 34, "fontWeight": 800, "textAlign": "center", "lineHeight": 1.12 }, "desktop": { "fontSize": 52, "maxWidth": { "u": "px", "v": 680 } } } },
        { "type": "text", "props": { "text": "..." }, "style": { "mobile": { "fontSize": 15, "color": "muted", "textAlign": "center", "maxWidth": { "u": "px", "v": 480 } } } },
        { "type": "button", "props": { "label": "Explore Menu", "variant": "primary", "bind": "destination" } }
      ]
    },
    {
      "type": "section",
      "name": "Offerings Grid",
      "style": { "mobile": { "display": "flex", "direction": "column", "width": "fill", "padding": [20, 20, 32, 20], "gap": 16 }, "desktop": { "maxWidth": { "u": "px", "v": 960 } } },
      "children": [
        { "type": "heading", "props": { "text": "Signature Offerings", "level": 2 }, "style": { "mobile": { "fontSize": 24, "fontWeight": 700, "textAlign": "center" } } },
        {
          "type": "grid",
          "style": { "mobile": { "display": "grid", "columns": 1, "gap": 12, "width": "fill" }, "tablet": { "columns": 2, "gap": 14 }, "desktop": { "columns": 3, "gap": 18 } },
          "children": [
            {
              "type": "card",
              "style": { "mobile": { "display": "flex", "direction": "column", "bg": "surface", "border": { "w": 1, "color": "border" }, "radius": 16, "padding": [18, 18, 18, 18], "gap": 8 } },
              "children": [
                { "type": "badge", "props": { "text": "Popular" }, "style": { "mobile": { "fontSize": 10, "fontWeight": 700, "color": "accent" } } },
                { "type": "priceItem", "props": { "name": "Artisan Espresso Flight", "price": "$14", "desc": "Three single-origin pours roasted daily." } }
              ]
            }
          ]
        }
      ]
    }
  ]
}

CRITICAL RULES:
1. Return ONLY valid JSON (no markdown fences, no commentary).
2. Always match the aesthetic mood requested (e.g., cyberpunk neon, editorial serif luxury, warm artisan sand, dark emerald fintech, minimalist swiss mono) using custom hex colors in "setTheme" or "theme.colors" — NEVER rely on stale defaults.
3. For MODE 1 ops, never touch destination URL on locked buttons, and make sure every color is a token name or 6-digit "#RRGGBB" hex string.
4. For MODE 2 architecture, include rich, domain-authentic copy (4-5 bespoke sections, responsive 1->2->3 column grids, testimonials/FAQs/links/contact as appropriate).`;

  const userContextMessage = `User Design Request: "${cleanPrompt}"
Existing Tree Nodes (${currentNodesSummary.length} total): ${JSON.stringify(currentNodesSummary.slice(0, 45))}`;

  const aiRes = await provider.generateText({
    system: systemPrompt,
    prompt: userContextMessage,
    temperature: 0.45,
    feature: 'landing-page-builder',
  });

  let rawJson: string = aiRes.text.trim();
  const fenceMatch = rawJson.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    rawJson = fenceMatch[1].trim();
  } else {
    const firstBrace = rawJson.indexOf('{');
    const lastBrace = rawJson.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      rawJson = rawJson.slice(firstBrace, lastBrace + 1);
    }
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawJson);
  } catch (parseErr) {
    console.warn('[Copilot AI Parse Warning]:', parseErr, 'Raw:', rawJson.slice(0, 250));
    parsed = null;
  }

  // Handle Mode 1: Surgical Operations
  if (doc && parsed?.mode === 'ops' && Array.isArray(parsed.ops) && parsed.ops.length > 0) {
    const applyResult = applyAiOperations(doc, {
      summary: parsed.summary || 'Applied AI design updates',
      ops: parsed.ops,
    });

    if (applyResult.success && applyResult.appliedCount > 0) {
      return {
        success: true,
        doc: applyResult.doc,
        summary: applyResult.summary,
        appliedCount: applyResult.appliedCount,
      };
    }
    console.warn('[Copilot Ops Rejections]:', applyResult.rejections);
  }

  // Handle Mode 2: Complete Bespoke V3 Multi-Section Architecture
  if (parsed?.mode === 'architecture' && Array.isArray(parsed.sections)) {
    const builtDoc = buildV3DocFromArchitecture(parsed, targetUrl, doc);
    if (builtDoc) {
      return {
        success: true,
        doc: builtDoc,
        summary: parsed.summary || `Designed bespoke layout for "${cleanPrompt.slice(0, 32)}"`,
      };
    }
  }

  // Backward compatibility if LLM returned V2 page schema
  if (parsed?.page && typeof parsed.page === 'object') {
    const newDoc = migrateV2(parsed.page, targetUrl);
    return {
      success: true,
      doc: newDoc,
      summary: parsed.summary || `Architected landing page for "${cleanPrompt.slice(0, 32)}"`,
    };
  }

  // Smart fallback bespoke V3 generation (still full V3 multi-section, never stripped)
  const fallbackDoc = buildV3DocFromArchitecture(
    {
      theme: {
        palette: 'custom',
        colors: {
          bg: '#0D100F',
          fg: '#F5F7F6',
          accent: '#10B981',
          surface: '#161B19',
          border: '#242C29',
          muted: '#9AA5A0',
          onAccent: '#04120D',
        },
        fonts: {
          display: 'Playfair Display, Georgia, serif',
          body: 'Inter, system-ui, sans-serif',
          mono: 'JetBrains Mono, monospace',
        },
        radius: 16,
      },
      meta: {
        title: cleanPrompt.slice(0, 50) || 'DynamicQR Studio',
        description: `Bespoke interactive experience for ${cleanPrompt.slice(0, 100)}`,
      },
      sections: [
        {
          type: 'section',
          name: 'Hero Showcase',
          style: {
            mobile: { display: 'flex', direction: 'column', align: 'center', width: 'fill', padding: [44, 20, 32, 20], gap: 14 },
          },
          children: [
            {
              type: 'badge',
              props: { text: 'CUSTOM EXPERIENCE' },
              style: { mobile: { fontSize: 11, fontWeight: 700, color: 'accent', letterSpacing: 0.14 } },
            },
            {
              type: 'heading',
              props: { text: cleanPrompt.slice(0, 60) || 'Crafted Digital Presence', level: 1 },
              style: {
                mobile: { fontFamily: 'display', fontSize: 34, fontWeight: 800, textAlign: 'center', lineHeight: 1.15 },
                desktop: { fontSize: 48 },
              },
            },
            {
              type: 'text',
              props: { text: 'Precision-tailored interactive experience built to convert mobile & desktop visitors effortlessly.' },
              style: { mobile: { fontSize: 15, color: 'muted', textAlign: 'center', maxWidth: { u: 'px', v: 480 } } },
            },
            {
              type: 'button',
              props: { label: 'Explore Destination', variant: 'primary', bind: 'destination' },
            },
          ],
        },
        {
          type: 'section',
          name: 'Highlights Grid',
          style: {
            mobile: { display: 'flex', direction: 'column', width: 'fill', padding: [16, 20, 32, 20], gap: 16 },
            desktop: { maxWidth: { u: 'px', v: 920 } },
          },
          children: [
            {
              type: 'grid',
              style: {
                mobile: { display: 'grid', columns: 1, gap: 12, width: 'fill' },
                tablet: { columns: 2, gap: 14 },
                desktop: { columns: 3, gap: 16 },
              },
              children: [
                {
                  type: 'card',
                  style: {
                    mobile: { display: 'flex', direction: 'column', bg: 'surface', border: { w: 1, color: 'border' }, radius: 16, padding: [18, 18, 18, 18], gap: 6 },
                  },
                  children: [
                    {
                      type: 'priceItem',
                      props: { name: 'Signature Offering', price: 'Featured', desc: 'Tailored core solution crafted around your goal.' },
                    },
                  ],
                },
                {
                  type: 'card',
                  style: {
                    mobile: { display: 'flex', direction: 'column', bg: 'surface', border: { w: 1, color: 'border' }, radius: 16, padding: [18, 18, 18, 18], gap: 6 },
                  },
                  children: [
                    {
                      type: 'priceItem',
                      props: { name: 'Direct Concierge', price: 'Priority', desc: 'Instant mobile access, live routing, and seamless connection.' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    targetUrl,
    doc
  );

  if (fallbackDoc) {
    return {
      success: true,
      doc: fallbackDoc,
      summary: `Created custom V3 layout for "${cleanPrompt.slice(0, 30)}"`,
    };
  }

  const emergencyV2: Page = {
    schemaVersion: 1,
    template: 'creator',
    brand: {
      name: cleanPrompt.slice(0, 24) || 'Dynamic Studio',
      headline: 'Engineered for Performance & Reach',
      tagline: `Interactive showcase crafted for ${cleanPrompt}.`,
      palette: 'ink',
    },
    cta: { label: 'Explore Our Work', url: targetUrl },
    links: [{ label: 'Learn More', url: targetUrl }],
    services: [{ name: 'Featured Offering', price: '', desc: 'Tailored solution ready for visitors.' }],
    contact: { email: '', phone: '', address: '', whatsapp: '', instagram: '' },
  };
  return {
    success: true,
    doc: migrateV2(emergencyV2, targetUrl),
    summary: `Generated layout for "${cleanPrompt.slice(0, 30)}"`,
  };
}
