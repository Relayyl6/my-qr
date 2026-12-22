import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import { Plus, ExternalLink, LayoutTemplate, ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function PagesHubPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/#workspace');
  }

  const ws = await ensureActiveWorkspace(user.id);
  const pages = await prisma.page.findMany({
    where: { workspaceId: ws.workspaceId },
    orderBy: { updatedAt: 'desc' },
    take: 100,
  });

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-6 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <Link
              href="/#workspace"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3"
              aria-label="Back to workspace"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                Workspace / Pages
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Pages &amp; Storefronts</h1>
            </div>
          </div>

          <Link
            href="/pages/new"
            className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>New page</span>
          </Link>
        </header>

        {pages.length === 0 ? (
          <div className="rounded-3xl bg-surface-1 border border-border p-10 text-center space-y-4">
            <LayoutTemplate className="w-10 h-10 text-brand mx-auto" />
            <div className="space-y-1">
              <h2 className="text-lg font-bold">Start from 50 tailored templates</h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Build link-in-bio pages, digital cards, storefronts, menus, bookings, and event pages with publish-time Looks.
              </p>
            </div>
            <Link
              href="/pages/new"
              className="min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Pick a template</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pages.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl bg-surface-1 border border-border p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase text-brand">
                      {p.kind.replace(/_/g, ' ')}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-surface-2 border border-border text-muted-foreground">
                      {p.publicationState.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <h3 className="text-base font-bold truncate">{p.title}</h3>
                  <p className="text-xs font-mono text-muted-foreground truncate">/p/{p.slug}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
                  <span className="text-xs text-muted-foreground">Look: {p.lookId.replace('look_', '')}</span>
                  <Link
                    href={`/p/${p.slug}`}
                    className="min-h-[36px] px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <span>Open</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
