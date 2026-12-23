import type { Metadata } from 'next';
import { ExpiredFallbackView, type ExpiredResourceKind } from '@/components/ExpiredFallbackView';

export const metadata: Metadata = {
  title: 'Expired | DynamicQR',
  robots: { index: false, follow: false },
};

export default async function ExpiredLinkPage({
  searchParams,
}: {
  searchParams?: Promise<{ kind?: string }> | { kind?: string };
}) {
  const sp = searchParams ? await Promise.resolve(searchParams) : {};
  const rawKind = (sp?.kind || 'link').toLowerCase();
  const kind: ExpiredResourceKind =
    rawKind === 'profile' || rawKind === 'vcard' || rawKind === 'page' ? rawKind : 'link';

  return <ExpiredFallbackView kind={kind} showOwnerHint />;
}
