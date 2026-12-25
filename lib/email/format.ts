// lib/email/format.ts — Shared regex-powered email rich-text formatter,
// merge-tag engine (with {{var|fallback}}), template validator, and editor key handler.

export interface EmailMergeToken {
  key: string;
  label: string;
  example: string;
  scope: 'all' | 'customer' | 'platform';
}

export const EMAIL_MERGE_TOKENS: EmailMergeToken[] = [
  { key: 'first_name', label: 'First Name', example: 'Alex', scope: 'all' },
  { key: 'email', label: 'Email', example: 'alex@example.com', scope: 'all' },
  { key: 'site_url', label: 'Site URL', example: 'https://dynamicqr.co', scope: 'all' },
  { key: 'list_name', label: 'List Name', example: 'VIP Guests', scope: 'customer' },
  { key: 'date', label: 'Today Date', example: 'Dec 23, 2026', scope: 'all' },
  { key: 'year', label: 'Year', example: '2026', scope: 'all' },
  { key: 'unsubscribe_url', label: 'Unsubscribe URL', example: '#unsubscribe', scope: 'all' },
];

const KNOWN_MERGE_KEYS = new Set(EMAIL_MERGE_TOKENS.map((t) => t.key));

const MERGE_TAG_REGEX = /\{\{\s*([a-zA-Z0-9_]+)(?:\s*\|\s*([^}]*?))?\s*\}\}/g;
const BULLET_LINE_REGEX = /^(\s*)(?:•|[-*])\s+(.*)$/;
const ORDERED_LINE_REGEX = /^(\s*)(\d+)\.\s+(.*)$/;
const HEADING_LINE_REGEX = /^(#{1,3})\s+(.*)$/;
const QUOTE_LINE_REGEX = /^>\s?(.*)$/;
const DIVIDER_LINE_REGEX = /^(?:---+|\*\*\*+)\s*$/;

function escapeBasicHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeInlineHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed === '#') return trimmed;
  if (/^\{\{\s*[a-zA-Z0-9_]+(?:\s*\|\s*[^}]*?)?\s*\}\}$/.test(trimmed)) {
    // Reject dangerous schemes inside merge-tag fallbacks (e.g. {{url|javascript:alert(1)}})
    if (/(?:javascript|vbscript|data)\s*:/i.test(trimmed)) {
      return null;
    }
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (!['https:', 'http:', 'mailto:', 'tel:'].includes(parsed.protocol)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Applies inline markdown formatting (**bold**, __underline__, *italic*, `code`, [label](url))
 * ONLY outside existing HTML tags so rich HTML templates remain untouched.
 */
function applyInlineFormatting(input: string): string {
  const segments = input.split(/(<[^>]+>)/g);
  return segments
    .map((seg) => {
      if (!seg || seg.startsWith('<')) return seg;
      return seg
        .replace(
          /\[([^\]]+)\]\(([^)\s]+)\)/g,
          (_match, label: string, url: string) => {
            const safe = sanitizeInlineHref(url);
            const safeLabel = escapeBasicHtml(label);
            if (!safe) return safeLabel;
            return `<a href="${escapeBasicHtml(safe)}" style="color:#2F6B4F;font-weight:600;text-decoration:underline;">${safeLabel}</a>`;
          }
        )
        .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
        .replace(/__([^_\n]+)__/g, '<u>$1</u>')
        .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s.,!?;:)]|$)/g, '$1<em>$2</em>')
        .replace(
          /`([^`\n]+)`/g,
          '<code style="background:#F3F4F6;padding:1px 5px;border-radius:4px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;">$1</code>'
        );
    })
    .join('');
}

/**
 * Compiles plain text, markdown-lite (`•`, `-`, `*`, `1.`, `##`, `>`, `---`, `**bold**`,
 * `*italic*`, `[label](url)`), or raw HTML email bodies into clean inbox-safe HTML.
 */
export function compileRichEmailBody(raw: string): string {
  const normalized = String(raw || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return '';

  // If the author pasted a complete block HTML document/template, apply only inline
  // markdown outside HTML tags + preserve block markup directly.
  // Strip active/dangerous tags and inline event handlers even in rich HTML bodies
  if (/<(table|div|p|h[1-6]|ul|ol|blockquote)\b/i.test(normalized)) {
    const scrubbed = normalized
      .replace(/<\s*(script|style|iframe|object|embed|form|input|button|meta|link|base)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/<\s*(script|style|iframe|object|embed|form|input|button|meta|link|base)\b[^>]*\/?>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(href|src)\s*=\s*(["'])\s*(?:javascript|vbscript|data)\s*:[^"']*\2/gi, '$1="#"');
    return applyInlineFormatting(scrubbed);
  }

  const lines = normalized.split('\n');
  const htmlOut: string[] = [];
  let paraBuffer: string[] = [];
  let bulletBuffer: string[] = [];
  let orderedBuffer: string[] = [];
  let quoteBuffer: string[] = [];

  const flushParagraph = () => {
    if (paraBuffer.length === 0) return;
    const inner = paraBuffer.map((l) => applyInlineFormatting(l)).join('<br/>');
    htmlOut.push(
      `<p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#374151;">${inner}</p>`
    );
    paraBuffer = [];
  };

  const flushBullets = () => {
    if (bulletBuffer.length === 0) return;
    const items = bulletBuffer
      .map(
        (item) =>
          `<li style="margin:0 0 6px 0;line-height:1.55;">${applyInlineFormatting(item)}</li>`
      )
      .join('');
    htmlOut.push(
      `<ul style="margin:0 0 16px 0;padding-left:22px;color:#374151;font-size:15px;">${items}</ul>`
    );
    bulletBuffer = [];
  };

  const flushOrdered = () => {
    if (orderedBuffer.length === 0) return;
    const items = orderedBuffer
      .map(
        (item) =>
          `<li style="margin:0 0 6px 0;line-height:1.55;">${applyInlineFormatting(item)}</li>`
      )
      .join('');
    htmlOut.push(
      `<ol style="margin:0 0 16px 0;padding-left:22px;color:#374151;font-size:15px;">${items}</ol>`
    );
    orderedBuffer = [];
  };

  const flushQuote = () => {
    if (quoteBuffer.length === 0) return;
    const inner = quoteBuffer.map((l) => applyInlineFormatting(l)).join('<br/>');
    htmlOut.push(
      `<blockquote style="margin:0 0 16px 0;padding:12px 16px;border-left:3px solid #2F6B4F;background:#F7F8F5;border-radius:0 8px 8px 0;color:#374151;font-size:14px;line-height:1.6;">${inner}</blockquote>`
    );
    quoteBuffer = [];
  };

  const flushAll = () => {
    flushParagraph();
    flushBullets();
    flushOrdered();
    flushQuote();
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushAll();
      continue;
    }

    if (DIVIDER_LINE_REGEX.test(trimmed)) {
      flushAll();
      htmlOut.push(
        `<hr style="border:none;border-top:1px solid #E5E7EB;margin:20px 0;" />`
      );
      continue;
    }

    const headingMatch = trimmed.match(HEADING_LINE_REGEX);
    if (headingMatch) {
      flushAll();
      const level = headingMatch[1].length;
      const size = level === 1 ? '24px' : level === 2 ? '20px' : '16px';
      const tag = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3';
      htmlOut.push(
        `<${tag} style="margin:0 0 12px 0;font-size:${size};font-weight:700;line-height:1.3;color:#11140F;letter-spacing:-0.02em;">${applyInlineFormatting(headingMatch[2])}</${tag}>`
      );
      continue;
    }

    const bulletMatch = rawLine.match(BULLET_LINE_REGEX);
    if (bulletMatch) {
      flushParagraph();
      flushOrdered();
      flushQuote();
      bulletBuffer.push(bulletMatch[2].trim());
      continue;
    }

    const orderedMatch = rawLine.match(ORDERED_LINE_REGEX);
    if (orderedMatch) {
      flushParagraph();
      flushBullets();
      flushQuote();
      orderedBuffer.push(orderedMatch[3].trim());
      continue;
    }

    const quoteMatch = trimmed.match(QUOTE_LINE_REGEX);
    if (quoteMatch) {
      flushParagraph();
      flushBullets();
      flushOrdered();
      quoteBuffer.push(quoteMatch[1].trim());
      continue;
    }

    flushBullets();
    flushOrdered();
    flushQuote();
    paraBuffer.push(rawLine);
  }

  flushAll();
  return htmlOut.join('\n');
}

/**
 * Interpolates {{key}} and {{key|fallback}} merge tags safely using regex.
 */
export function interpolateMergeTags(
  template: string,
  vars: Record<string, string | undefined | null>,
  options?: { escapeHtml?: boolean }
): string {
  const shouldEscape = options?.escapeHtml !== false;
  return String(template || '').replace(
    MERGE_TAG_REGEX,
    (fullMatch, rawKey: string, rawFallback?: string) => {
      const key = String(rawKey || '').trim().toLowerCase();
      const rawVal = vars[key];
      const hasVal = rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '';
      const resolved = hasVal
        ? String(rawVal)
        : rawFallback !== undefined
          ? rawFallback
          : key === 'first_name'
            ? 'there'
            : fullMatch;
      return shouldEscape && resolved !== fullMatch ? escapeBasicHtml(resolved) : resolved;
    }
  );
}

export interface EmailTemplateValidation {
  valid: boolean;
  warnings: string[];
  detectedTags: string[];
  unknownTags: string[];
}

/**
 * Validates merge-tag syntax, braces, links, and common pitfalls in email drafts.
 */
export function validateEmailTemplate(
  subject: string,
  body: string
): EmailTemplateValidation {
  const combined = `${subject}\n${body}`;
  const warnings: string[] = [];
  const detectedSet = new Set<string>();
  const unknownSet = new Set<string>();

  const opens = (combined.match(/\{\{/g) || []).length;
  const closes = (combined.match(/\}\}/g) || []).length;
  if (opens !== closes) {
    warnings.push(
      `Unbalanced merge-tag braces detected (${opens} "{{" vs ${closes} "}}").`
    );
  }

  let match: RegExpExecArray | null;
  const scanRegex = new RegExp(MERGE_TAG_REGEX.source, 'g');
  while ((match = scanRegex.exec(combined)) !== null) {
    const key = (match[1] || '').toLowerCase();
    detectedSet.add(key);
    if (!KNOWN_MERGE_KEYS.has(key)) {
      unknownSet.add(key);
    }
  }

  if (unknownSet.size > 0) {
    warnings.push(
      `Unknown variable${unknownSet.size === 1 ? '' : 's'}: ${Array.from(unknownSet)
        .map((k) => `{{${k}}}`)
        .join(', ')}`
    );
  }

  if (/href\s*=\s*["']\s*javascript:/i.test(body)) {
    warnings.push('Blocked unsafe javascript: link detected in email body.');
  }

  if (/href\s*=\s*["']\s*(?:https:\/\/example\.com)?\s*["']/i.test(body)) {
    warnings.push('Placeholder link detected (empty or example.com). Update before sending.');
  }

  return {
    valid: warnings.length === 0,
    warnings,
    detectedTags: Array.from(detectedSet),
    unknownTags: Array.from(unknownSet),
  };
}

/**
 * Regex/plain Find & Replace utility for email composer bulk edits.
 */
export function applyEmailFindReplace(input: {
  source: string;
  find: string;
  replace: string;
  useRegex: boolean;
  caseSensitive: boolean;
}): { result: string; matchCount: number; error?: string } {
  if (!input.find) return { result: input.source, matchCount: 0 };
  try {
    const flags = input.caseSensitive ? 'g' : 'gi';
    const pattern = input.useRegex
      ? new RegExp(input.find, flags)
      : new RegExp(input.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags);
    const matches = input.source.match(pattern);
    return {
      result: input.source.replace(pattern, input.replace),
      matchCount: matches ? matches.length : 0,
    };
  } catch (err) {
    return {
      result: input.source,
      matchCount: 0,
      error: err instanceof Error ? err.message : 'Invalid regular expression',
    };
  }
}

/**
 * Smart keyboard handler for email textareas:
 * - Enter inside `• `, `- `, `* `, or `1. ` auto-continues (or exits on empty item)
 * - Ctrl/Cmd+B wraps selection in **bold**
 * - Ctrl/Cmd+I wraps selection in *italic*
 */
export function handleEmailComposerKeyDown(
  e: React.KeyboardEvent<HTMLTextAreaElement>,
  value: string,
  setValue: (next: string) => void
) {
  const el = e.currentTarget;
  const start = el.selectionStart;
  const end = el.selectionEnd;

  // Ctrl/Cmd + B / I shortcuts
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
    const k = e.key.toLowerCase();
    if (k === 'b' || k === 'i') {
      e.preventDefault();
      const wrap = k === 'b' ? '**' : '*';
      const selected = value.slice(start, end) || (k === 'b' ? 'bold text' : 'italic text');
      const next = value.slice(0, start) + wrap + selected + wrap + value.slice(end);
      setValue(next);
      window.setTimeout(() => {
        el.focus();
        el.setSelectionRange(start + wrap.length, start + wrap.length + selected.length);
      }, 0);
      return;
    }
  }

  // Smart Enter continuation for bullet & numbered lists
  if (e.key === 'Enter' && !e.shiftKey && start === end) {
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const lineEndIdx = value.indexOf('\n', start);
    const currentLine = value.slice(lineStart, lineEndIdx === -1 ? value.length : lineEndIdx);

    const bulletMatch = currentLine.match(/^(\s*)(•|[-*])\s+(.*)$/);
    if (bulletMatch) {
      e.preventDefault();
      const [, indent, marker, content] = bulletMatch;
      if (!content.trim()) {
        // Exit list by removing the empty marker
        const next = value.slice(0, lineStart) + value.slice(start);
        setValue(next);
        window.setTimeout(() => {
          el.focus();
          el.setSelectionRange(lineStart, lineStart);
        }, 0);
      } else {
        const insertion = `\n${indent}${marker} `;
        const next = value.slice(0, start) + insertion + value.slice(end);
        setValue(next);
        const caret = start + insertion.length;
        window.setTimeout(() => {
          el.focus();
          el.setSelectionRange(caret, caret);
        }, 0);
      }
      return;
    }

    const orderedMatch = currentLine.match(/^(\s*)(\d+)\.\s+(.*)$/);
    if (orderedMatch) {
      e.preventDefault();
      const [, indent, numStr, content] = orderedMatch;
      if (!content.trim()) {
        const next = value.slice(0, lineStart) + value.slice(start);
        setValue(next);
        window.setTimeout(() => {
          el.focus();
          el.setSelectionRange(lineStart, lineStart);
        }, 0);
      } else {
        const nextNum = parseInt(numStr, 10) + 1;
        const insertion = `\n${indent}${nextNum}. `;
        const next = value.slice(0, start) + insertion + value.slice(end);
        setValue(next);
        const caret = start + insertion.length;
        window.setTimeout(() => {
          el.focus();
          el.setSelectionRange(caret, caret);
        }, 0);
      }
    }
  }
}
