/**
 * Original token-colored inline SVG artwork for SiteModal (Workstream O4).
 * Decorative only (`aria-hidden="true"`), zero third-party logos.
 */
export function SiteModalPromoArt({
  discountLabel,
  code,
}: {
  discountLabel?: string | null;
  code?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className="relative w-full h-full min-h-[160px] md:min-h-[460px] rounded-2xl bg-brand text-brand-foreground overflow-hidden flex flex-col items-center justify-center p-6 text-center select-none"
    >
      {/* Subtle decorative dots */}
      <svg className="absolute inset-0 w-full h-full opacity-20" viewBox="0 0 320 480" fill="none">
        <circle cx="42" cy="64" r="6" fill="currentColor" />
        <circle cx="270" cy="84" r="4" fill="currentColor" />
        <circle cx="248" cy="390" r="8" fill="currentColor" />
        <circle cx="64" cy="402" r="5" fill="currentColor" />
        <circle cx="160" cy="42" r="3" fill="currentColor" />
        <circle cx="290" cy="240" r="5" fill="currentColor" />
        <circle cx="28" cy="260" r="4" fill="currentColor" />
      </svg>

      <div className="relative z-10 w-full max-w-[240px] space-y-4">
        <p className="text-[44px] md:text-[56px] font-extrabold leading-none tracking-tight">
          {discountLabel || 'OFFER'}
        </p>

        {code && (
          <>
            <div className="w-full border-t border-dashed border-brand-foreground/40" />
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] opacity-80 block">
                Checkout code
              </span>
              <span className="inline-block rounded-xl bg-brand-foreground/15 border border-brand-foreground/25 px-4 py-2 font-mono text-base font-bold tracking-wider">
                {code}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function SiteModalTryFreeArt() {
  return (
    <div
      aria-hidden="true"
      className="relative w-full h-full min-h-[160px] md:min-h-[460px] rounded-2xl bg-surface-2 border border-border text-foreground overflow-hidden flex flex-col items-center justify-center p-6 text-center select-none"
    >
      <div className="relative z-10 w-full max-w-[230px] rounded-2xl bg-surface-1 border border-border p-4 shadow-sm space-y-3">
        <div className="w-24 h-24 mx-auto rounded-xl bg-foreground/5 border border-border grid grid-cols-5 gap-1 p-2">
          {Array.from({ length: 25 }).map((_, idx) => (
            <span
              key={idx}
              className={`rounded-[2px] ${
                [0, 1, 2, 4, 5, 10, 12, 14, 15, 18, 20, 22, 24].includes(idx)
                  ? 'bg-foreground'
                  : 'bg-brand/25'
              }`}
            />
          ))}
        </div>
        <div className="space-y-1">
          <p className="font-mono text-xs font-bold text-brand">dynamicqr.co/x7K9p</p>
          <p className="text-[11px] text-muted-foreground">Live in 10 seconds · 5 free links</p>
        </div>
      </div>
    </div>
  );
}
