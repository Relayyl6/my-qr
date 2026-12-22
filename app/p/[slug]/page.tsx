import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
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

  // Workstream Y: Neutral visitor paused page (HTTP 200, noindex — never exposes internal paywall/draft UI)
  if (!isLive) {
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
