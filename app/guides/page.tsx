import Link from 'next/link';
import { ArrowLeft, BookOpen, Sparkles } from 'lucide-react';
import WalkthroughVideoPlayer from '@/components/guides/WalkthroughVideoPlayer';
import Footer from '@/components/Footer';

export const metadata = {
  title: 'Video Guides & Product Walkthrough — DynamicQR',
  description:
    'Watch an interactive chaptered walkthrough of DynamicQR dynamic routing, storefronts, vCards, mailing lists, visual pages, and live scan maps.',
};

export default function GuidesPage() {
  return (
    <div className="min-h-screen bg-[#F7F8F5] dark:bg-[#080907] text-[#11140F] dark:text-[#EEF0EA]">
      <nav className="sticky top-0 z-40 border-b border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5]/90 dark:bg-[#080907]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="w-8 h-8 rounded-lg border border-border bg-surface-1 hover:bg-surface-2 inline-flex items-center justify-center shrink-0"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground leading-none mb-0.5">
                Resources / Video Guides
              </p>
              <h1 className="text-sm sm:text-base font-bold tracking-tight truncate">
                Product Walkthrough
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/docs"
              className="h-8 px-3 rounded-lg border border-border bg-surface-1 hover:bg-surface-2 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5 text-brand" />
              <span className="hidden sm:inline">API Docs</span>
            </Link>
            <Link
              href="/#workspace"
              className="h-8 px-3.5 rounded-lg bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#06110C] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Open Workspace</span>
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <WalkthroughVideoPlayer />
      </main>

      <Footer theme="dark" />
    </div>
  );
}
