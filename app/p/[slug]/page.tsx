import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import { PAGE_TEMPLATE_OUTLINES } from '@/lib/pages/templates';
import { extractPageCustomContent } from '@/lib/pages/templateContent';
import { PublishedPageView } from '@/components/pages/PublishedPageView';
import { ExpiredFallbackView } from '@/components/ExpiredFallbackView';
import DraftPreviewBanner from '@/components/DraftPreviewBanner';

export const dynamic = 'force-dynamic';

function safeDecodeSlug(raw: string): string | null {
  try {
    return decodeURIComponent(raw).toLowerCase();
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const slugFold = safeDecodeSlug(slug);
  if (!slugFold) {
    return { title: 'Page not found', robots: { index: false, follow: false } };
  }

  const page = await prisma.page.findUnique({ where: { slugFold } });
  if (!page) {
    return { title: 'Page not found', robots: { index: false, follow: false } };
  }

  const isLive = ['live_free', 'live_extension', 'live_paid'].includes(page.publicationState);
  const doc = ((page.publishedDoc || page.doc) as Record<string, unknown>) || {};
  const description = typeof doc.subtitle === 'string' && doc.subtitle.trim()
    ? doc.subtitle.trim()
    : `${page.title} on DynamicQR`;

  return {
    title: isLive ? page.title : 'Page Expired | DynamicQR',
    description: isLive ? description : undefined,
    openGraph: isLive
      ? {
          title: page.title,
          description,
          type: 'website',
        }
      : undefined,
    robots: isLive && page.seoIndexable ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function CanonicalPublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const slugFold = safeDecodeSlug(slug);
  if (!slugFold) notFound();

  const page = await prisma.page.findUnique({ where: { slugFold } });
  if (!page) notFound();

  const viewer = await getCurrentUser().catch(() => null);
  let isOwner = Boolean(viewer && viewer.id === page.createdById);
  if (viewer && !isOwner) {
    const ws = await ensureActiveWorkspace(viewer.id).catch(() => null);
    if (ws && ws.workspaceId === page.workspaceId) {
      isOwner = true;
    }
  }

  const isLive = ['live_free', 'live_extension', 'live_paid'].includes(page.publicationState);

  const isDraftOwnerPreview = !isLive && isOwner && page.publicationState === 'draft';

  if (!isLive && !isDraftOwnerPreview) {
    if (isOwner) {
      const isDraft = page.publicationState === 'draft';
      const canExtend = page.publicationState === 'paused_paywall' && !page.extensionUsed;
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
          <div className="max-w-md w-full rounded-xl bg-surface-1 border border-border p-6 space-y-4">
            <div className="space-y-1.5 text-center">
              <span className="inline-flex rounded-md bg-surface-2 border border-border px-2.5 py-0.5 text-[10px] font-mono uppercase text-muted-foreground">
                Owner View &middot; {page.publicationState === 'paused_paywall' ? 'expired' : page.publicationState.replace(/_/g, ' ')}
              </span>
              <h1 className="text-lg font-bold tracking-tight">
                {isDraft
                  ? 'This page is saved as a draft'
                  : 'Your page has expired, and your content is safe'}
              </h1>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {isDraft ? (
                  <>
                    Visitors cannot see <span className="font-mono text-foreground">/p/{page.slug}</span> until you publish it from your Pages hub.
                  </>
                ) : canExtend ? (
                  <>
                    Visitors currently see an expired notice. You can still extend <span className="font-mono text-foreground">/p/{page.slug}</span> once by 5 days from Pages, or upgrade to Pro.
                  </>
                ) : (
                  <>
                    Visitors currently see an expired notice. Upgrade anytime to bring <span className="font-mono text-foreground">/p/{page.slug}</span> back online, or export your data.
                  </>
                )}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {isDraft ? (
                <Link
                  href="/pages"
                  className="w-full h-9 px-4 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center justify-center hover:opacity-90"
                >
                  Open Pages to publish
                </Link>
              ) : (
                <>
                  {canExtend && (
                    <Link
                      href="/pages"
                      className="w-full h-9 px-4 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center justify-center hover:opacity-90"
                    >
                      Extend Profile visibility?
                    </Link>
                  )}
                  <Link
                    href={`/pricing?plan=pro&returnTo=${encodeURIComponent(`/p/${page.slug}`)}`}
                    className={`w-full h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center ${
                      canExtend
                        ? 'bg-surface-2 hover:bg-surface-3 border border-border text-foreground'
                        : 'bg-brand text-brand-foreground hover:opacity-90'
                    }`}
                  >
                    Upgrade to Pro
                  </Link>
                </>
              )}
              <a
                href={`data:application/json;charset=utf-8,${exportPayload}`}
                download={`${page.slug}-page-data.json`}
                className="w-full h-9 px-4 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium text-foreground inline-flex items-center justify-center"
              >
                Download my page data (.json)
              </a>
              <Link
                href="/pages"
                className="w-full h-8 px-4 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center justify-center"
              >
                Open Pages hub
              </Link>
            </div>
          </div>
        </main>
      );
    }

    return <ExpiredFallbackView kind="page" showOwnerHint />;
  }

  // Record page view asynchronously (non-blocking) — never count owner or draft previews
  if (!isOwner && !isDraftOwnerPreview) {
    prisma.page
      .update({
        where: { id: page.id },
        data: { views30dCache: { increment: 1 } },
      })
      .catch(() => {});
  }

  const doc = ((isDraftOwnerPreview ? page.doc : page.publishedDoc || page.doc) as Record<string, unknown>) || {};
  const blocks = Array.isArray(doc.blocks)
    ? (doc.blocks as Array<{ id: string; type: string; props?: Record<string, unknown> }>)
    : [];
  const matchedTemplate = page.templateId
    ? PAGE_TEMPLATE_OUTLINES.find((t) => t.id === page.templateId)
    : undefined;
  const subtitle = typeof doc.subtitle === 'string' ? doc.subtitle : undefined;
  const ctaLabel = typeof doc.ctaLabel === 'string' ? doc.ctaLabel : undefined;
  const ctaUrl = typeof doc.ctaUrl === 'string' ? doc.ctaUrl : undefined;
  const customContent = extractPageCustomContent(doc);

  return (
    <>
      {isDraftOwnerPreview && (
        <DraftPreviewBanner
          label="Draft Preview"
          message={`Only you can see /p/${page.slug} until you publish it.`}
          editHref={`/builder/${page.id}`}
          editLabel="Edit in Builder"
          manageHref="/pages"
          manageLabel="Publish in Pages"
        />
      )}
      <PublishedPageView
        pageId={page.id}
        slug={page.slug}
        title={page.title}
        subtitle={subtitle}
        kind={page.kind}
        lookId={page.lookId}
        template={matchedTemplate}
        ctaLabel={ctaLabel}
        ctaUrl={ctaUrl}
        customContent={customContent}
        blocks={blocks}
        isOwner={isOwner}
      />
    </>
  );
}
