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
