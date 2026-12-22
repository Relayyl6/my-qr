// lib/email/composer.ts — Structured EmailDocument block compiler (Workstream F)

export type EmailBlock =
  | { type: 'heading'; text: string; level?: 1 | 2 }
  | { type: 'paragraph'; text: string }
  | { type: 'image'; src: string; alt: string; href?: string }
  | { type: 'button'; label: string; href: string }
  | { type: 'divider' }
  | { type: 'callout'; title?: string; text: string };

export interface EmailDocument {
  subject: string;
  preheader?: string;
  brandName?: string;
  blocks: EmailBlock[];
}

export interface CompiledEmail {
  subject: string;
  html: string;
  text: string;
}

const ALLOWED_URL_PROTOCOLS = new Set(['https:', 'mailto:', 'tel:']);

export function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeEmailUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (!ALLOWED_URL_PROTOCOLS.has(parsed.protocol)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function compileEmailDocument(doc: EmailDocument): CompiledEmail {
  const brand = escapeHtml(doc.brandName || 'DynamicQR');
  const preheader = doc.preheader ? escapeHtml(doc.preheader) : '';

  const htmlBlocks: string[] = [];
  const textBlocks: string[] = [];

  for (const block of doc.blocks) {
    switch (block.type) {
      case 'heading': {
        const tag = block.level === 2 ? 'h2' : 'h1';
        const size = block.level === 2 ? '20px' : '24px';
        htmlBlocks.push(
          `<tr><td style="padding:8px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;"><${tag} style="margin:0;font-size:${size};line-height:1.3;color:#11140F;">${escapeHtml(block.text)}</${tag}></td></tr>`
        );
        textBlocks.push(block.text.toUpperCase());
        break;
      }
      case 'paragraph': {
        htmlBlocks.push(
          `<tr><td style="padding:6px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:15px;line-height:1.6;color:#374151;">${escapeHtml(block.text).replace(/\n/g, '<br />')}</td></tr>`
        );
        textBlocks.push(block.text);
        break;
      }
      case 'image': {
        const safeSrc = sanitizeEmailUrl(block.src);
        if (!safeSrc || !safeSrc.startsWith('https://')) break;
        const imgTag = `<img src="${escapeHtml(safeSrc)}" alt="${escapeHtml(block.alt)}" style="display:block;width:100%;max-width:560px;height:auto;border-radius:12px;border:0;" />`;
        const safeHref = block.href ? sanitizeEmailUrl(block.href) : null;
        const inner = safeHref ? `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${imgTag}</a>` : imgTag;
        htmlBlocks.push(`<tr><td style="padding:12px 0;">${inner}</td></tr>`);
        textBlocks.push(`[Image: ${block.alt}]${safeHref ? ` (${safeHref})` : ''}`);
        break;
      }
      case 'button': {
        const safeHref = sanitizeEmailUrl(block.href);
        if (!safeHref) break;
        htmlBlocks.push(
          `<tr><td style="padding:14px 0;"><a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;background-color:#2F6B4F;color:#FFFFFF;text-decoration:none;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;font-weight:600;border-radius:10px;">${escapeHtml(block.label)}</a></td></tr>`
        );
        textBlocks.push(`${block.label}: ${safeHref}`);
        break;
      }
      case 'divider': {
        htmlBlocks.push(
          `<tr><td style="padding:12px 0;"><hr style="border:none;border-top:1px solid #E5E7EB;margin:0;" /></td></tr>`
        );
        textBlocks.push('---');
        break;
      }
      case 'callout': {
        const titleHtml = block.title
          ? `<div style="font-weight:700;color:#11140F;margin-bottom:4px;">${escapeHtml(block.title)}</div>`
          : '';
        htmlBlocks.push(
          `<tr><td style="padding:10px 0;"><div style="padding:14px 16px;background-color:#F3F4F6;border-left:3px solid #2F6B4F;border-radius:8px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;line-height:1.5;color:#374151;">${titleHtml}${escapeHtml(block.text)}</div></td></tr>`
        );
        textBlocks.push(block.title ? `${block.title}: ${block.text}` : block.text);
        break;
      }
    }
  }

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background-color:#F9FAFB;">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;">${preheader}</div>` : ''}
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F9FAFB;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E5E7EB;border-radius:16px;padding:28px;">
          <tr><td style="padding-bottom:16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#2F6B4F;">${brand}</td></tr>
          ${htmlBlocks.join('\n          ')}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject: doc.subject,
    html,
    text: textBlocks.join('\n\n'),
  };
}
