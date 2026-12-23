import Link from 'next/link';
import { Clock } from 'lucide-react';

export type ExpiredResourceKind = 'link' | 'profile' | 'vcard' | 'page';

const COPY_BY_KIND: Record<ExpiredResourceKind, { eyebrow: string; title: string; body: string }> = {
  link: {
    eyebrow: 'Link Expired',
    title: 'This link has expired',
    body: 'This link is no longer active. Please contact the owner if you need an updated address.',
  },
  profile: {
    eyebrow: 'Profile Expired',
    title: 'This business profile has expired',
    body: 'This business profile is currently unavailable. Please contact the business owner directly for current information.',
  },
  vcard: {
    eyebrow: 'Card Expired',
    title: 'This contact card has expired',
    body: 'This digital business card is no longer active. Please contact the owner for their updated contact details.',
  },
  page: {
    eyebrow: 'Page Expired',
    title: 'This page has expired',
    body: 'This page is currently unavailable. Please contact the business owner if you were expecting to view it.',
  },
};

/**
 * Clean, minimal, token-aligned fallback view for expired links, business profiles, vCards, and pages.
 * Strictly adheres to existing design tokens (no gradients, no glow orbs, no oversized AI-style cards).
 */
export function ExpiredFallbackView({
  kind = 'link',
  showOwnerHint = false,
}: {
  kind?: ExpiredResourceKind;
  showOwnerHint?: boolean;
}) {
  const copy = COPY_BY_KIND[kind] || COPY_BY_KIND.link;

  return (
    <main className="min-h-[100dvh] w-full bg-background text-foreground flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-xl bg-surface-1 border border-border p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-2 border border-border text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>{copy.eyebrow}</span>
          </span>
          <span className="text-[11px] font-mono text-muted-foreground">DynamicQR</span>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-lg font-bold tracking-tight text-foreground leading-snug">
            {copy.title}
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {copy.body}
          </p>
        </div>

        <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-2.5">
          <Link
            href="/"
            className="h-9 px-4 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold text-foreground inline-flex items-center justify-center transition-colors"
          >
            Go home
          </Link>
          {showOwnerHint && (
            <Link
              href="/?auth=signin&next=%2F%23workspace"
              className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Are you the owner? Sign in
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
