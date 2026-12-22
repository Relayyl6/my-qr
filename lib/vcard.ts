// lib/vcard.ts — Hardened RFC 6350 / vCard 3.0 generator (Workstream L2)

export interface VCardContact {
  name: string;
  firstName?: string;
  lastName?: string;
  title?: string;
  company?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  website?: string;
  address?: string;
  note?: string;
  instagram?: string;
  /** Optional base64-encoded JPEG/PNG avatar (capped <= 30KB base64). */
  photoBase64?: string;
  photoType?: 'JPEG' | 'PNG';
}

/**
 * Strips CR/LF to prevent vCard property injection and escapes `,`, `;`, `\` per RFC 6350/2426.
 */
export function escapeVCardValue(raw: string, preserveNewlines = false): string {
  const str = String(raw || '');
  const sanitized = preserveNewlines
    ? str.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
    : str.replace(/[\r\n]+/g, ' ').trim();

  return sanitized
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

/**
 * Folds a single vCard content line at <= 75 UTF-8 octets using CRLF + single space per RFC 6350.
 */
export function foldVCardLine(line: string, maxOctets = 75): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= maxOctets) return line;

  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = maxOctets;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    if (currentBytes + chBytes > limit && current.length > 0) {
      chunks.push(current);
      current = ` ${ch}`;
      currentBytes = 1 + chBytes;
      limit = maxOctets;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current) chunks.push(current);
  return chunks.join('\r\n');
}

/**
 * Generates an RFC 6350 / vCard 3.0 compliant payload with property-injection protection,
 * escaping, 75-octet folding, and CRLF line endings.
 */
export function generateVCard(contact: VCardContact): string {
  const rawName = (contact.name || `${contact.firstName || ''} ${contact.lastName || ''}`).trim() || 'Contact';
  const parts = rawName.split(/\s+/);
  const firstName = (contact.firstName ?? parts[0] ?? 'Contact').trim();
  const lastName = (contact.lastName ?? parts.slice(1).join(' ')).trim();

  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escapeVCardValue(lastName)};${escapeVCardValue(firstName)};;;`,
    `FN:${escapeVCardValue(rawName)}`,
  ];

  if (contact.company?.trim()) {
    lines.push(`ORG:${escapeVCardValue(contact.company)}`);
  }
  if (contact.title?.trim()) {
    lines.push(`TITLE:${escapeVCardValue(contact.title)}`);
  }
  if (contact.phone?.trim()) {
    lines.push(`TEL;TYPE=CELL,VOICE:${escapeVCardValue(contact.phone)}`);
  }
  if (contact.whatsapp?.trim()) {
    lines.push(`TEL;TYPE=WHATSAPP:${escapeVCardValue(contact.whatsapp)}`);
  }
  if (contact.email?.trim()) {
    lines.push(`EMAIL;TYPE=WORK,INTERNET:${escapeVCardValue(contact.email)}`);
  }
  if (contact.website?.trim()) {
    lines.push(`URL:${escapeVCardValue(contact.website)}`);
  }
  if (contact.address?.trim()) {
    lines.push(`ADR;TYPE=WORK:;;${escapeVCardValue(contact.address)};;;;`);
  }
  if (contact.instagram?.trim()) {
    const handle = contact.instagram.trim().replace(/^@/, '').replace(/[\r\n]+/g, '');
    if (handle) {
      lines.push(`X-SOCIALPROFILE;TYPE=instagram:https://instagram.com/${escapeVCardValue(handle)}`);
    }
  }
  if (contact.photoBase64 && contact.photoBase64.length <= 32_000) {
    const cleanB64 = contact.photoBase64.replace(/[^A-Za-z0-9+/=]/g, '');
    const type = contact.photoType === 'PNG' ? 'PNG' : 'JPEG';
    if (cleanB64) {
      lines.push(`PHOTO;ENCODING=b;TYPE=${type}:${cleanB64}`);
    }
  }
  if (contact.note?.trim()) {
    lines.push(`NOTE:${escapeVCardValue(contact.note, true)}`);
  }

  lines.push('END:VCARD');
  return lines.map((l) => foldVCardLine(l)).join('\r\n');
}
