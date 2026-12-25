import { buildMenuPageMetadata, loadMenuPageData } from '@/lib/catalog/loadMenuPage';
import MenuInteractiveView from '@/components/MenuInteractiveView';
import MicroSaasTelemetryBeacon from '@/components/MicroSaasTelemetryBeacon';
import DraftPreviewBanner from '@/components/DraftPreviewBanner';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata({
  params,
}: {
  params: { slug: string } | Promise<{ slug: string }>;
}) {
  const { slug } = await Promise.resolve(params);
  return buildMenuPageMetadata(slug);
}

export default async function MenuPublicPage({
  params,
}: {
  params: { slug: string } | Promise<{ slug: string }>;
}) {
  const { slug } = await Promise.resolve(params);
  const { item, isOwner, isSignedIn, ssrHitStatus, safeSections, spec, ownerOrders, jsonLd } =
    await loadMenuPageData(slug);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      {!item.active && isOwner && (
        <DraftPreviewBanner
          label="Draft Preview"
          message={`Only you can see /m/${slug} until you publish it.`}
          manageHref="/#workspace?section=menu"
          manageLabel="Manage Profile"
        />
      )}
      <MicroSaasTelemetryBeacon itemId={item.id} ssrHitStatus={ssrHitStatus} />
      <MenuInteractiveView
        itemId={item.id}
        isOwner={isOwner}
        isSignedIn={isSignedIn}
        slug={slug}
        title={item.title}
        currency={spec.currency || '$'}
        sections={safeSections}
        bannerUrl={spec.bannerUrl || ''}
        logoUrl={spec.logoUrl || ''}
        showBranding={spec.showBranding !== false}
        displayMode={spec.displayMode || 'cards'}
        rawSpec={spec}
        initialOrders={ownerOrders}
      />
    </>
  );
}
