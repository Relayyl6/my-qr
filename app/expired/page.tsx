import type { Metadata } from 'next';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  ExpiredFallbackView,
  type ExpiredOwnerContext,
  type ExpiredResourceKind,
} from '@/components/ExpiredFallbackView';
import type { MicroSaasLifecycle } from '@/lib/lifecycle/publication';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Expired | DynamicQR',
  robots: { index: false, follow: false },
};

export default async function ExpiredLinkPage({
  searchParams,
}: {
  searchParams?: Promise<{ kind?: string; id?: string }> | { kind?: string; id?: string };
}) {
  const sp = searchParams ? await Promise.resolve(searchParams) : {};
  const rawKind = (sp?.kind || 'link').toLowerCase();
  const kind: ExpiredResourceKind =
    rawKind === 'profile' || rawKind === 'vcard' || rawKind === 'page' ? rawKind : 'link';

  const sectionHref =
    kind === 'profile'
      ? '/#workspace?section=menu'
      : kind === 'vcard'
      ? '/#workspace?section=vcard'
      : kind === 'page'
      ? '/pages'
      : '/#workspace';

  const user = await getCurrentUser().catch(() => null);
  let ownerContext: ExpiredOwnerContext | null = null;

  if (user) {
    const requestedId = typeof sp?.id === 'string' && sp.id.trim() ? sp.id.trim() : null;
    const ledger = await prisma.freePublishLedger
      .findUnique({ where: { userId: user.id } })
      .catch(() => null);

    let canExtend = true;
    let extendEndpoint: string | null = null;
    let liveHref: string | null = null;

    if (requestedId && (kind === 'profile' || kind === 'vcard')) {
      const item = await prisma.microSaasItem
        .findFirst({
          where: { id: requestedId, userId: user.id },
          select: { id: true, type: true, slug: true, spec: true },
        })
        .catch(() => null);
      if (item) {
        const spec = (item.spec as Record<string, any>) || {};
        const lc = (spec.lifecycle as Partial<MicroSaasLifecycle>) || {};
        canExtend = !lc.extensionUsed;
        extendEndpoint = `/api/microsaas/${encodeURIComponent(item.id)}/extend-trial`;
        liveHref = item.type === 'menu' ? `/m/${item.slug}` : `/c/${item.slug}`;
      }
    } else if (ledger && ledger.trialItemId) {
      canExtend = !ledger.extensionUsed;
      if (ledger.trialItemKind === 'menu' || ledger.trialItemKind === 'vcard') {
        extendEndpoint = `/api/microsaas/${encodeURIComponent(ledger.trialItemId)}/extend-trial`;
        const item = await prisma.microSaasItem
          .findFirst({ where: { id: ledger.trialItemId, userId: user.id }, select: { type: true, slug: true } })
          .catch(() => null);
        if (item) liveHref = item.type === 'menu' ? `/m/${item.slug}` : `/c/${item.slug}`;
      } else {
        extendEndpoint = `/api/pages/${encodeURIComponent(ledger.trialItemId)}/extend-trial`;
        const pg = await prisma.page
          .findFirst({ where: { id: ledger.trialItemId }, select: { slug: true } })
          .catch(() => null);
        if (pg) liveHref = `/p/${pg.slug}`;
      }
    }

    ownerContext = {
      canExtend,
      extendEndpoint,
      sectionHref,
      liveHref,
      upgradeHref: `/pricing?plan=pro&returnTo=${encodeURIComponent(liveHref || sectionHref)}`,
    };
  }

  return (
    <ExpiredFallbackView
      kind={kind}
      showOwnerHint={!user}
      ownerContext={ownerContext}
    />
  );
}
