'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export function ExpiredOwnerActions({
  extendEndpoint,
  sectionHref,
  liveHref,
  canExtend,
  upgradeHref = '/pricing?plan=pro',
}: {
  extendEndpoint?: string | null;
  sectionHref: string;
  liveHref?: string | null;
  canExtend: boolean;
  upgradeHref?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extended, setExtended] = useState(false);

  const handleExtend = async () => {
    if (!extendEndpoint) {
      router.push(sectionHref);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(extendEndpoint, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not extend visibility.');
        return;
      }
      setExtended(true);
      if (liveHref) {
        router.push(liveHref);
        router.refresh();
      } else {
        router.refresh();
      }
    } catch {
      setError('Network error while extending visibility.');
    } finally {
      setBusy(false);
    }
  };

  if (extended) {
    return (
      <div className="w-full space-y-2.5">
        <p className="text-xs font-medium text-brand">
          Extended by 5 days. Your link is live again.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={liveHref || sectionHref}
            className="h-9 px-4 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center justify-center hover:opacity-90 transition-opacity"
          >
            Open live link
          </Link>
          <Link
            href={upgradeHref}
            className="h-9 px-4 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold text-foreground inline-flex items-center justify-center transition-colors"
          >
            Upgrade to Pro
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {canExtend ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleExtend}
            className="h-9 px-4 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{busy ? 'Extending…' : 'Extend Profile visibility?'}</span>
          </button>
        ) : (
          <Link
            href={sectionHref}
            className="h-9 px-4 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold text-foreground inline-flex items-center justify-center transition-colors"
          >
            Open in dashboard
          </Link>
        )}

        <Link
          href={upgradeHref}
          className="h-9 px-4 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold text-foreground inline-flex items-center justify-center transition-colors"
        >
          Upgrade to Pro
        </Link>
      </div>
      {error && <p className="text-[11px] text-destructive">{error}</p>}
    </div>
  );
}
