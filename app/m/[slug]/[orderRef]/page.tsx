import { notFound } from 'next/navigation';
import { buildMenuPageMetadata, loadMenuPageData } from '@/lib/catalog/loadMenuPage';
import MenuInteractiveView from '@/components/MenuInteractiveView';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function safeDecodeOrderRef(raw: string): string | null {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string; orderRef: string } | Promise<{ slug: string; orderRef: string }>;
}) {
  const { slug, orderRef } = await Promise.resolve(params);
  const decoded = safeDecodeOrderRef(orderRef);
  if (!decoded) return { title: 'Order Not Found | DynamicQR' };
  return buildMenuPageMetadata(slug, decoded);
}

export default async function MenuOrderDetailRoutePage({
  params,
}: {
  params: { slug: string; orderRef: string } | Promise<{ slug: string; orderRef: string }>;
}) {
  const { slug, orderRef } = await Promise.resolve(params);
  const decodedRef = safeDecodeOrderRef(orderRef);
  if (!decodedRef) notFound();

  const { item, isOwner, isSignedIn, safeSections, spec, ownerOrders, jsonLd } =
    await loadMenuPageData(slug, { skipScan: true });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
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
        initialOrderRef={decodedRef}
      />
    </>
  );
}
