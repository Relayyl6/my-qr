import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { LookRenderer } from '@/components/looks/LookRenderer';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await prisma.page.findUnique({
    where: { slugFold: decodeURIComponent(slug).toLowerCase() },
  });

  if (!page) {
    return { title: 'Page not found', robots: { index: false, follow: false } };
  }

  const isLive = ['live_free', 'live_extension', 'live_paid'].includes(page.publicationState);
  return {
    title: isLive ? page.title : 'This page is taking a break',
    robots: isLive && page.seoIndexable ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function CanonicalPublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await prisma.page.findUnique({
    where: { slugFold: decodeURIComponent(slug).toLowerCase() },
  });

  if (!page) {
    notFound();
  }

  const isLive = ['live_free', 'live_extension', 'live_paid'].includes(page.publicationState);

  // Workstream Y: Neutral visitor paused page vs calm owner recovery screen (HTTP 200, noindex)
  if (!isLive) {
    const viewer = await getCurrentUser().catch(() => null);
    const isOwner = Boolean(viewer && viewer.id === page.createdById);

    if (isOwner) {
      const exportPayload = encodeURIComponent(
        JSON.stringify(
          {
            id: page.id,
            slug: page.slug,
            title: page.title,
            kind: page.kind,
            publicationState: page.publicationState,
            doc: page.publishedDoc || page.doc,
            exportedAt: new Date().toISOString(),
          },
          null,
          2
        )
      );

      return (
        <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-surface-1 border border-border p-8 space-y-5 shadow-xs">
            <div className="space-y-2 text-center">
              <span className="inline-flex rounded-full bg-surface-2 border border-border px-3 py-1 text-[11px] font-mono uppercase text-muted-foreground">
                Owner View &middot; {page.publicationState.replace('_', ' ')}
              </span>
              <h1 className="text-xl font-bold tracking-tight">
                Your page is paused, and your content is safe
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Visitors currently see a neutral &ldquo;This page is taking a break&rdquo; notice. Upgrade anytime to bring{' '}
                <span className="font-mono text-foreground">/p/{page.slug}</span> back live immediately, or export your data.
              </p>
            </div>
            <div className="flex flex-col gap-2.5">
              <Link
                href={`/pricing?plan=pro&returnTo=${encodeURIComponent(`/p/${page.slug}`)}`}
                className="w-full min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center justify-center hover:opacity-90 transition-opacity"
              >
                Upgrade to Pro to bring it back
              </Link>
              <a
                href={`data:application/json;charset=utf-8,${exportPayload}`}
                download={`${page.slug}-page-data.json`}
                className="w-full min-h-[44px] px-5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-sm font-medium text-foreground inline-flex items-center justify-center transition-colors"
              >
                Download my page data (.json)
              </a>
              <Link
                href="/pages/new"
                className="w-full min-h-[44px] px-5 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground inline-flex items-center justify-center transition-colors"
              >
                Keep as draft in workspace
              </Link>
            </div>
          </div>
        </main>
      );
    }

    return (
      <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-surface-1 border border-border p-8 text-center space-y-3">
          <h1 className="text-xl font-bold tracking-tight">This page is taking a break</h1>
          <p className="text-sm text-muted-foreground">
            Check back soon or reach out to the page owner directly.
          </p>
        </div>
      </main>
    );
  }

  const doc = ((page.publishedDoc || page.doc) as Record<string, unknown>) || {};
  const blocks = Array.isArray(doc.blocks)
    ? (doc.blocks as Array<{ id: string; type: string; props?: Record<string, unknown> }>)
    : [];

  return (
    <main className="min-h-screen bg-background text-foreground px-4 py-8 sm:px-6">
      <div className="max-w-4xl mx-auto">
        <LookRenderer
          lookId={page.lookId}
          title={page.title}
          subtitle={typeof doc.subtitle === 'string' ? doc.subtitle : undefined}
          slug={page.slug}
          kind={page.kind}
          blocks={blocks}
        />
      </div>
    </main>
  );
}
