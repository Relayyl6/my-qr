import Link from 'next/link';
import { Lock, Sparkles, ArrowRight } from 'lucide-react';

export default function PreviewRequiredPage() {
  return (
    <div className="min-h-screen bg-[#EEF0EA] dark:bg-[#080907] flex items-center justify-center p-4 text-[#11140F] dark:text-white">
      <div className="max-w-md w-full rounded-3xl border border-[#11140F]/10 dark:border-white/12 bg-white dark:bg-[#101211] p-7 sm:p-10 shadow-xl text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl mx-auto bg-emerald-500/15 border border-emerald-500/30 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#11140F]/5 dark:bg-white/10 text-[11px] font-mono font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#34D399]">
            <Sparkles className="w-3 h-3" />
            <span>Draft Preview</span>
          </span>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Publish to activate this code
          </h1>
          <p className="text-sm text-[#11140F]/65 dark:text-white/65 leading-relaxed">
            This QR code is currently an unpublished draft or uses premium features that have not been published yet. Publish it from your DynamicQR workspace to activate live scanning.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
          <Link
            href="/#workspace"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#34D399] hover:bg-[#29C58D] px-6 py-2.5 text-sm font-semibold text-[#080907] transition-colors shadow-xs"
          >
            <span>Open Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/pricing"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full border border-[#11140F]/15 dark:border-white/15 px-5 py-2.5 text-sm font-semibold hover:bg-[#11140F]/5 dark:hover:bg-white/10 transition-colors"
          >
            <span>View Plans</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
