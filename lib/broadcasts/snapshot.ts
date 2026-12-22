// lib/broadcasts/snapshot.ts — Immutable BroadcastSnapshot & sandboxed preview (Workstream G)
import crypto from 'node:crypto';
import { compileEmailDocument, type EmailDocument } from '@/lib/email/composer';

export interface BroadcastSnapshot {
  id: string;
  campaignId: string;
  createdAt: string;
  subject: string;
  html: string;
  text: string;
  sha256: string;
  recipientCount: number;
  immutable: true;
}

export function createBroadcastSnapshot(params: {
  id: string;
  campaignId: string;
  document: EmailDocument;
  recipientCount: number;
  now?: Date;
}): Readonly<BroadcastSnapshot> {
  const compiled = compileEmailDocument(params.document);
  const sha256 = crypto
    .createHash('sha256')
    .update(`${compiled.subject}\n${compiled.html}\n${compiled.text}`)
    .digest('hex');

  return Object.freeze({
    id: params.id,
    campaignId: params.campaignId,
    createdAt: (params.now || new Date()).toISOString(),
    subject: compiled.subject,
    html: compiled.html,
    text: compiled.text,
    sha256,
    recipientCount: Math.max(0, Math.floor(params.recipientCount)),
    immutable: true as const,
  });
}

export const SANDBOXED_PREVIEW_IFRAME_ATTRS = Object.freeze({
  sandbox: '', // No scripts, no same-origin, no forms, no popups
  referrerPolicy: 'no-referrer' as const,
});
