import Link from 'next/link';
import { Eye, ArrowRight, Pencil } from 'lucide-react';

interface DraftPreviewBannerProps {
  /** Short label shown in the badge, e.g. "Draft Preview" */
  label?: string;
  /** Message explaining visibility */
  message?: string;
  /** Optional direct link to edit/builder */
  editHref?: string;
  editLabel?: string;
  /** Optional link back to management hub */
  manageHref?: string;
  manageLabel?: string;
}

/**
 * Slim sticky banner displayed strictly to the authenticated owner/admin
 * when previewing an unpublished draft across Pages, vCards, Business Profiles,
 * Wi-Fi cards, and Landing Pages.
 */
export default function DraftPreviewBanner({
  label = 'Draft Preview',
  message = 'Only you can see this until you publish.',
  editHref,
  editLabel = 'Edit',
  manageHref,
  manageLabel = 'Manage',
}: DraftPreviewBannerProps) {
  return (
    <div
      role="status"
      aria-label="Draft preview notice"
      className="sticky top-0 z-50 w-full border-b border-amber-500/30 bg-[#FEF8E7]/95 dark:bg-[#1A160B]/95 backdrop-blur-md text-[#11140F] dark:text-[#FBF4DC]"
    >
      <div className="max-w-5xl mx-auto px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/35 text-amber-800 dark:text-amber-300 font-semibold text-[10.5px] uppercase tracking-wide shrink-0">
            <Eye className="w-3 h-3" />
            <span>{label}</span>
          </span>
          <span className="text-[11.5px] text-[#11140F]/75 dark:text-[#FBF4DC]/75 truncate">
            {message}
          </span>
        </div>

        {(editHref || manageHref) && (
          <div className="flex items-center gap-1.5 shrink-0">
            {editHref && (
              <Link
                href={editHref}
                className="h-7 px-2.5 rounded-lg bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-[11px] font-semibold inline-flex items-center gap-1 hover:opacity-90 transition-opacity"
              >
                <Pencil className="w-3 h-3" />
                <span>{editLabel}</span>
              </Link>
            )}
            {manageHref && (
              <Link
                href={manageHref}
                className="h-7 px-2.5 rounded-lg bg-white/80 dark:bg-white/10 border border-[#11140F]/15 dark:border-white/15 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-white dark:hover:bg-white/15 transition-colors"
              >
                <span>{manageLabel}</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
