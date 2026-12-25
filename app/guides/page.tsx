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
      {/* Mobile/Portrait tablet: solid sticky header above 16:9 stage.
          Desktop/Landscape (lg+): translucent glass header floating cleanly over the full-screen video. */}
      <nav className="sticky lg:fixed top-0 inset-x-0 z-40 border-b border-[#11140F]/10 dark:border-white/10 lg:border-white/10 bg-[#F7F8F5]/90 dark:bg-[#080907]/90 lg:bg-gradient-to-b lg:from-black/75 lg:via-black/45 lg:to-transparent lg:backdrop-blur-[2px] backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="w-8 h-8 rounded-lg border border-border lg:border-white/20 bg-surface-1 lg:bg-black/45 lg:text-white hover:bg-surface-2 lg:hover:bg-black/70 inline-flex items-center justify-center shrink-0 transition-colors"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground lg:text-white/65 leading-none mb-0.5">
                Resources / Video Guides
              </p>
              <h1 className="text-sm sm:text-base font-bold tracking-tight truncate lg:text-white">
                Product Walkthrough
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/docs"
              className="h-8 px-3 rounded-lg border border-border lg:border-white/20 bg-surface-1 lg:bg-black/45 lg:text-white hover:bg-surface-2 lg:hover:bg-black/70 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-brand lg:text-[#00E9A3]" />
              <span className="hidden sm:inline">API Docs</span>
            </Link>
            <Link
              href="/#workspace"
              className="h-8 px-3.5 rounded-lg bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Open Workspace</span>
            </Link>
          </div>
        </div>
      </nav>

      <main className="w-full pb-12">
        <WalkthroughVideoPlayer />
      </main>

      <Footer theme="dark" />
    </div>
  );
}
