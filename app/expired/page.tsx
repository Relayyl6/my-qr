import Link from 'next/link';
import type { Metadata } from 'next';
import { Clock, ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Link Expired | DynamicQR',
  robots: { index: false, follow: false },
};

export default function ExpiredLinkPage() {
  return (
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-3xl bg-surface-1 border border-border p-8 text-center space-y-5 shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-surface-2 border border-border text-muted-foreground flex items-center justify-center mx-auto">
          <Clock className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            This link has expired
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Unclaimed quick links stay active for 30 days. Create a free account anytime to keep your short links and QR codes live permanently.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
          <Link
            href="/#quick-create"
            className="w-full sm:w-auto min-h-[44px] px-5 rounded-full bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
          >
            <span>Create a new link</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/"
            className="w-full sm:w-auto min-h-[44px] px-5 rounded-full bg-surface-2 border border-border text-sm font-medium text-foreground inline-flex items-center justify-center hover:bg-surface-3 transition-colors"
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
