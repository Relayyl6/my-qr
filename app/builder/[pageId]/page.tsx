import React from 'react';
import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth';
import { evaluatePublishRequirements, PLANS, PlanTier } from '@/lib/plans';
import { prisma } from '@/lib/prisma';
import { migrateV2 } from '@/lib/builder/migrate-v2';
import { BuilderShell } from '@/components/builder/BuilderShell';
import { Page } from '@/lib/page/schema';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

interface BuilderPageProps {
  params: {
    pageId: string;
  };
}

export default async function BuilderPage({ params }: BuilderPageProps) {
  const { pageId } = params;

  let landingPage: any = null;
  let workspacePage: any = null;
  let destinationUrl = 'https://dynamicqr.io';

  const currentUser = await getCurrentUser().catch(() => null);
  const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
  const isAdmin = Boolean(currentUser?.email && currentUser.email.toLowerCase() === adminEmail);

  if (pageId !== 'demo') {
    try {
      landingPage = await prisma.landingPage.findFirst({
        where: {
          OR: [
            { id: pageId },
            { qrLinkId: pageId },
            { qrLink: { shortCode: pageId } },
          ],
        },
        include: { qrLink: true },
      });
      if (landingPage) {
        const canViewDraft =
          landingPage.published ||
          isAdmin ||
          Boolean(currentUser && landingPage.qrLink?.userId === currentUser.id);
        if (!canViewDraft) {
          notFound();
        }
        if (landingPage.qrLink?.destinationUrl) {
          destinationUrl = landingPage.qrLink.destinationUrl;
        }
      } else {
        workspacePage = await prisma.page.findFirst({
          where: {
            OR: [{ id: pageId }, { slug: pageId }],
          },
        });
        if (workspacePage) {
          const isAllowed =
            isAdmin ||
            (currentUser &&
              (workspacePage.createdById === currentUser.id ||
                (currentUser.activeWorkspaceId && workspacePage.workspaceId === currentUser.activeWorkspaceId)));
          if (!isAllowed) {
            notFound();
          }
          const wpDoc = (workspacePage.doc || {}) as Record<string, any>;
          if (typeof wpDoc.ctaUrl === 'string' && wpDoc.ctaUrl.trim()) {
            destinationUrl = wpDoc.ctaUrl.trim();
          }
        } else {
          const link = await prisma.qrLink.findFirst({
            where: {
              OR: [{ id: pageId }, { shortCode: pageId }],
            },
          });
          if (link) {
            const canViewLink =
              isAdmin || Boolean(currentUser && link.userId === currentUser.id);
            if (!canViewLink) {
              notFound();
            }
            if (link.destinationUrl) {
              destinationUrl = link.destinationUrl;
            }
          }
        }
      }
    } catch (err) {
      console.warn('Builder DB lookup fallback to demo:', err);
    }
  }

  // Construct initial V2 page representation or preserve existing V3 document
  const rawSpec = (landingPage?.spec || workspacePage?.doc) as any;
  let initialDoc: any = null;

  if (rawSpec && rawSpec.schemaVersion === 3 && rawSpec.nodes) {
    initialDoc = rawSpec;
  } else if (workspacePage) {
    const wpDoc = (workspacePage.doc || {}) as Record<string, any>;
    const wpLinks = Array.isArray(wpDoc.blocks)
      ? wpDoc.blocks
          .filter((b: any) => b?.type === 'link' && b?.url)
          .map((b: any) => ({ label: String(b.label || 'Visit link'), url: String(b.url) }))
      : [];
    const initialV2Page: Page = {
      schemaVersion: 1,
      template: 'creator',
      brand: {
        name: workspacePage.title || 'Untitled Page',
        headline: typeof wpDoc.headline === 'string' && wpDoc.headline.trim() ? wpDoc.headline : workspacePage.title || 'Welcome',
        tagline: typeof wpDoc.subtitle === 'string' ? wpDoc.subtitle : '',
        palette: 'ink',
      },
      cta: {
        label: typeof wpDoc.ctaLabel === 'string' && wpDoc.ctaLabel.trim() ? wpDoc.ctaLabel : 'Get Started',
        url: destinationUrl,
      },
      links: wpLinks,
      services: [],
      contact: {
        phone: '',
        email: currentUser?.email || '',
        whatsapp: '',
        instagram: '',
        address: '',
      },
    };
    initialDoc = migrateV2(initialV2Page, destinationUrl);
  } else {
    const initialV2Page: Page = rawSpec && typeof rawSpec === 'object' && rawSpec.brand
      ? (rawSpec as Page)
      : {
          schemaVersion: 1,
          template: 'creator',
          brand: {
            name: 'Yemuel Creative Studio',
            headline: 'Architecting Digital Identity',
            tagline: 'Precision engineered web experiences and interactive systems for modern businesses.',
            palette: 'ink',
          },
          cta: {
            label: 'Explore Our Work',
            url: destinationUrl,
          },
          links: [
            { label: 'Client Portfolio & Case Studies', url: 'https://github.com' },
            { label: 'Schedule an Architecture Consultation', url: 'https://cal.com' },
          ],
          services: [
            { name: 'Core Design Engine', price: '₦150,000', desc: 'Full custom design tokens and interactive prototypes.' },
            { name: 'Cloud Infrastructure', price: '₦220,000', desc: 'Edge routing, multi-domain SSL, and sub-50ms latency.' },
            { name: 'Physical Print Suite', price: '₦45,000', desc: '300 DPI vector poster and table tent print generation.' },
          ],
          contact: {
            phone: '+234 801 234 5678',
            email: 'founder@yemuel.io',
            whatsapp: '2348012345678',
            instagram: '@yemuel',
            address: '14 Victoria Island, Lagos',
          },
        };

    initialDoc = migrateV2(initialV2Page, destinationUrl);
  }

  const handleSave = async (doc: any, publish: boolean = true, preservePublishedStatus: boolean = false) => {
    'use server';
    if (pageId && pageId !== 'demo') {
      const user = await getCurrentUser();
      if (!user) {
        throw new Error('Sign in required to save changes.');
      }
      const userIsAdmin = user.email.toLowerCase() === adminEmail;

      if (publish && !preservePublishedStatus) {
        const evalResult = evaluatePublishRequirements({
          userTier: user.tier,
          isAdmin: userIsAdmin,
          features: ['visual_studio'],
        });
        if (!evalResult.allowed) {
          throw new Error(`${evalResult.upgradeButtonLabel} to publish Visual Studio pages. You can Save to Draft cleanly.`);
        }
      }

      const existing = await prisma.landingPage.findFirst({
        where: {
          OR: [
            { id: pageId },
            { qrLinkId: pageId },
            { qrLink: { shortCode: pageId } },
          ],
        },
        include: { qrLink: true },
      });

      if (existing) {
        if (existing.qrLink.userId !== user.id && !userIsAdmin) {
          throw new Error('Access denied.');
        }
        if (publish && !preservePublishedStatus && !userIsAdmin && (user.tier || 'free').toLowerCase() !== 'ultra') {
          const allowedPages = PLANS[(user.tier || 'free').toLowerCase() as PlanTier]?.microsaas.landing_page ?? 1;
          const publishedCount = await prisma.landingPage.count({
            where: {
              qrLink: { userId: user.id },
              published: true,
              id: { not: existing.id },
            },
          });
          if (publishedCount >= allowedPages) {
            throw new Error(`Published landing page limit reached (${allowedPages}). Save as draft or upgrade.`);
          }
        }
        await prisma.landingPage.update({
          where: { id: existing.id },
          data: {
            spec: doc as any,
            ...(preservePublishedStatus ? {} : { published: publish }),
          },
        });
        if (!preservePublishedStatus) {
          await prisma.qrLink.update({
            where: { id: existing.qrLinkId },
            data: { type: 'landing-page', published: publish },
          });
        }
        revalidatePath(`/builder/${pageId}`);
        revalidatePath(`/links/${existing.qrLinkId}`);
        revalidatePath(`/page/${existing.qrLink.shortCode}`);
        revalidatePath(`/id/${existing.qrLink.shortCode}`);
        revalidatePath('/');
      } else {
        const existingPage = await prisma.page.findFirst({
          where: {
            OR: [{ id: pageId }, { slug: pageId }],
          },
        });
        if (existingPage) {
          const canEdit =
            userIsAdmin ||
            existingPage.createdById === user.id ||
            (user.activeWorkspaceId && existingPage.workspaceId === user.activeWorkspaceId);
          if (!canEdit) {
            throw new Error('Access denied.');
          }
          const nextState = publish
            ? ['live_paid', 'live_extension'].includes(existingPage.publicationState)
              ? existingPage.publicationState
              : (user.tier || 'free').toLowerCase() === 'free'
                ? 'live_free'
                : 'live_paid'
            : existingPage.publicationState;
          await prisma.page.update({
            where: { id: existingPage.id },
            data: {
              doc: doc as any,
              docVersion: { increment: 1 },
              docSchemaVersion: 3,
              ...(publish && !preservePublishedStatus
                ? {
                    publicationState: nextState,
                    publishedDoc: doc as any,
                    publishedAt: new Date(),
                    firstPublishedAt: existingPage.firstPublishedAt || new Date(),
                  }
                : {}),
            },
          });
          revalidatePath(`/builder/${pageId}`);
          revalidatePath(`/p/${existingPage.slug}`);
          revalidatePath('/pages');
          return;
        }
        const link = await prisma.qrLink.findFirst({
          where: {
            OR: [{ id: pageId }, { shortCode: pageId }],
          },
        });
        if (link) {
          if (link.userId !== user.id && !userIsAdmin) {
            throw new Error('Access denied.');
          }
          if (publish && !preservePublishedStatus && !userIsAdmin && (user.tier || 'free').toLowerCase() !== 'ultra') {
            const allowedPages = PLANS[(user.tier || 'free').toLowerCase() as PlanTier]?.microsaas.landing_page ?? 1;
            const publishedCount = await prisma.landingPage.count({
              where: {
                qrLink: { userId: user.id },
                published: true,
              },
            });
            if (publishedCount >= allowedPages) {
              throw new Error(`Published landing page limit reached (${allowedPages}). Save as draft or upgrade.`);
            }
          }
          const effectivePublish = preservePublishedStatus ? false : publish;
          await prisma.landingPage.create({
            data: {
              qrLinkId: link.id,
              spec: doc as any,
              published: effectivePublish,
            },
          });
          await prisma.qrLink.update({
            where: { id: link.id },
            data: { type: 'landing-page', ...(preservePublishedStatus ? {} : { published: effectivePublish }) },
          });
          revalidatePath(`/builder/${pageId}`);
          revalidatePath(`/links/${link.id}`);
          revalidatePath(`/page/${link.shortCode}`);
          revalidatePath(`/id/${link.shortCode}`);
          revalidatePath('/');
        }
      }
    }
  };

  return (
    <BuilderShell
      initialDoc={initialDoc}
      pageId={pageId}
      userTier={currentUser?.tier || 'free'}
      isAdmin={isAdmin}
      onSave={handleSave}
    />
  );
}
