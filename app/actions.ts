'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { normalizeUrl } from '@/lib/normalizeUrl';
import { getCurrentUser } from '@/lib/auth';
import { sendEmail, buildLimitWarningEmailHtml } from '@/lib/email/send';
import {
  evaluatePublishRequirements,
  getPlanEntitlements,
  getRoutingFeatureKeys,
  type GatedFeatureKey,
} from '@/lib/plans';

// Prevent overriding application routes
const reservedCodes = ['api', 'id', 'admin', '_next', 'favicon.ico', 'login', 'signup', 'inactive'];

// Zod schemas for validation
const linkSchema = z.object({
  shortCode: z
    .string()
    .min(3, 'Must be at least 3 characters')
    .max(32, 'Must be at most 32 characters')
    .regex(/^[a-z0-9-_]+$/, 'Only lowercase letters, numbers, hyphens, and underscores allowed')
    .refine((val) => !reservedCodes.includes(val), 'This short code is reserved'),
  destinationUrl: z.string().min(1, 'Destination URL is required'),
  label: z.string().nullish(),
  customDomainId: z.string().nullish(),
});

export type ActionState = {
  success?: boolean;
  published?: boolean;
  requiredPlan?: string;
  errors?: Record<string, string[]>;
  message?: string;
};

export async function createLink(prevState: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { message: 'You must be signed in to create a link.' };
  }

  const validated = linkSchema.safeParse({
    shortCode: formData.get('shortCode'),
    destinationUrl: formData.get('destinationUrl'),
    label: formData.get('label'),
    customDomainId: formData.get('customDomainId'),
  });

  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors };
  }

  const { shortCode, destinationUrl, label, customDomainId } = validated.data;
  const saveMode = formData.get('saveMode') === 'publish' ? 'publish' : 'draft';
  const shouldPublish = saveMode === 'publish';

  try {
    const normalizedUrl = normalizeUrl(destinationUrl);
    const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;
    const entitlements = getPlanEntitlements(user.tier);

    // Ownership check on custom domain regardless of draft/publish
    if (customDomainId && customDomainId !== 'default') {
      const domain = await prisma.customDomain.findFirst({
        where: { id: customDomainId, userId: user.id },
      });
      if (!domain) {
        return { message: 'Custom domain not found or access denied.' };
      }
    }

    // Plan gating applies ONLY when publishing; anyone can Save to Draft freely
    if (shouldPublish) {
      const publishedActiveCount = await prisma.qrLink.count({
        where: { userId: user.id, environment: 'live', isArchived: false, published: true },
      });

      const featuresUsed: GatedFeatureKey[] = [];
      if (customDomainId && customDomainId !== 'default') {
        featuresUsed.push('custom_domain');
      }

      const evalResult = evaluatePublishRequirements({
        userTier: user.tier,
        isAdmin,
        features: featuresUsed,
        quotas: [
          {
            key: 'link_slots',
            neededTotal: publishedActiveCount + 1,
            selector: (e) => e.link_slots,
          },
        ],
      });

      if (!evalResult.allowed) {
        if (!isAdmin && user.email && entitlements.link_slots !== null && publishedActiveCount >= entitlements.link_slots) {
          sendEmail({
            to: user.email,
            subject: `Limit Reached: ${entitlements.link_slots}/${entitlements.link_slots} QR links used on DynamicQR`,
            html: buildLimitWarningEmailHtml({
              email: user.email,
              tier: user.tier || 'free',
              metricName: 'Active QR Links',
              used: publishedActiveCount,
              limit: entitlements.link_slots,
              percentUsed: 100,
            }),
          }).catch((err) => console.error('[Limit Email Notification Error]:', err));
        }

        const reasons = evalResult.blockers.map((b) => b.label).join(', ');
        return {
          requiredPlan: evalResult.lowestCoveringPlan,
          message: `${evalResult.upgradeButtonLabel} to publish (${reasons}). You can still Save to Draft.`,
        };
      }
    }

    const existing = await prisma.qrLink.findUnique({ where: { shortCode } });
    if (existing) {
      return { errors: { shortCode: ['This short code is already taken'] } };
    }

    let parsedTracking: Record<string, unknown> | undefined;
    const rawTracking = formData.get('trackingJson');
    if (typeof rawTracking === 'string' && rawTracking.trim()) {
      try {
        const obj = JSON.parse(rawTracking);
        if (obj && typeof obj === 'object') parsedTracking = obj;
      } catch {
        // ignore malformed tracking JSON
      }
    }

    await prisma.qrLink.create({
      data: {
        shortCode,
        slugFold: shortCode.toLowerCase(),
        rootAllowed: true,
        qrPayloadKind: 'root',
        tracking: parsedTracking ? (parsedTracking as object) : undefined,
        destinationUrl: normalizedUrl,
        label: label || null,
        userId: user.id,
        published: shouldPublish,
        customDomainId: customDomainId && customDomainId !== 'default' ? customDomainId : null,
      },
    });

    if (shouldPublish && !isAdmin && user.email && entitlements.link_slots !== null) {
      const newActiveCount = await prisma.qrLink.count({
        where: { userId: user.id, environment: 'live', isArchived: false, published: true },
      });
      const percent = Math.round((newActiveCount / entitlements.link_slots) * 100);
      if (percent >= 80) {
        sendEmail({
          to: user.email,
          subject: percent >= 100
            ? `Limit Reached: ${newActiveCount}/${entitlements.link_slots} QR links used on DynamicQR`
            : `Plan Notice: ${percent}% of your QR link capacity used (${newActiveCount}/${entitlements.link_slots})`,
          html: buildLimitWarningEmailHtml({
            email: user.email,
            tier: user.tier || 'free',
            metricName: 'Active QR Links',
            used: newActiveCount,
            limit: entitlements.link_slots,
            percentUsed: percent,
          }),
        }).catch((err) => console.error('[Limit Email Notification Error]:', err));
      }
    }

    revalidatePath('/');
    return { success: true, published: shouldPublish };
  } catch (error) {
    return { message: 'Database error: Failed to create link.' };
  }
}

export async function updateLink(id: string, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { message: 'You must be signed in to update links.' };
  }

  const destinationUrl = formData.get('destinationUrl') as string;
  if (!destinationUrl) return { message: 'URL is required' };

  try {
    const link = await prisma.qrLink.findUnique({
      where: { id },
      include: { routingRules: true, landingPage: true },
    });
    if (!link || link.userId !== user.id) {
      return { message: 'Link not found or access denied.' };
    }

    const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;
    const rawSaveMode = formData.get('saveMode') as string | null;
    const nextPublished =
      rawSaveMode === 'publish' ? true : rawSaveMode === 'draft' ? false : link.published;

    // Enforce plan requirements when publishing OR modifying an already-published link
    if (nextPublished) {
      const featuresUsed: GatedFeatureKey[] = [...getRoutingFeatureKeys(link.routingRules)];
      if (link.customDomainId) featuresUsed.push('custom_domain');
      if (link.type === 'landing-page' || link.landingPage?.published) featuresUsed.push('landing_page');

      const publishedOtherCount = await prisma.qrLink.count({
        where: { userId: user.id, environment: 'live', isArchived: false, published: true, id: { not: id } },
      });
      const evalResult = evaluatePublishRequirements({
        userTier: user.tier,
        isAdmin,
        features: featuresUsed,
        quotas: [
          {
            key: 'link_slots',
            neededTotal: publishedOtherCount + 1,
            selector: (e) => e.link_slots,
          },
        ],
      });
      if (!evalResult.allowed) {
        const reasons = evalResult.blockers.map((b) => b.label).join(', ');
        return {
          requiredPlan: evalResult.lowestCoveringPlan,
          message: `${evalResult.upgradeButtonLabel} required (${reasons}).`,
        };
      }
    }

    await prisma.qrLink.update({
      where: { id },
      data: {
        destinationUrl: normalizeUrl(destinationUrl),
        published: nextPublished,
      },
    });

    revalidatePath('/');
    return { success: true, published: nextPublished };
  } catch (error) {
    return { message: 'Database error: Failed to update link.' };
  }
}

export async function publishQrLink(id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { message: 'You must be signed in to publish links.' };
  }

  try {
    const link = await prisma.qrLink.findUnique({
      where: { id },
      include: { routingRules: true, landingPage: true },
    });
    if (!link || link.userId !== user.id) {
      return { message: 'Link not found or access denied.' };
    }

    const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;

    const featuresUsed: GatedFeatureKey[] = [...getRoutingFeatureKeys(link.routingRules)];
    if (link.customDomainId) featuresUsed.push('custom_domain');
    if (link.type === 'landing-page' || link.landingPage?.published) featuresUsed.push('landing_page');

    const publishedOtherCount = await prisma.qrLink.count({
      where: { userId: user.id, environment: 'live', isArchived: false, published: true, id: { not: id } },
    });

    const evalResult = evaluatePublishRequirements({
      userTier: user.tier,
      isAdmin,
      features: featuresUsed,
      quotas: [
        {
          key: 'link_slots',
          neededTotal: publishedOtherCount + 1,
          selector: (e) => e.link_slots,
        },
      ],
    });

    if (!evalResult.allowed) {
      const reasons = evalResult.blockers.map((b) => b.label).join(', ');
      return {
        requiredPlan: evalResult.lowestCoveringPlan,
        message: `${evalResult.upgradeButtonLabel} to publish (${reasons}).`,
      };
    }

    await prisma.qrLink.update({
      where: { id },
      data: { published: true },
    });

    revalidatePath('/');
    revalidatePath(`/links/${id}`);
    revalidatePath(`/id/${link.shortCode}`);
    return { success: true, published: true };
  } catch {
    return { message: 'Database error: Failed to publish link.' };
  }
}

export async function unpublishQrLink(id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { message: 'You must be signed in to save links as draft.' };
  }
  try {
    const link = await prisma.qrLink.findUnique({ where: { id } });
    if (!link || link.userId !== user.id) {
      return { message: 'Link not found or access denied.' };
    }
    await prisma.qrLink.update({ where: { id }, data: { published: false } });
    revalidatePath('/');
    revalidatePath(`/links/${id}`);
    revalidatePath(`/id/${link.shortCode}`);
    return { success: true, published: false };
  } catch {
    return { message: 'Database error: Failed to move link to draft.' };
  }
}

export async function toggleArchiveLink(id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { message: 'You must be signed in to archive links.' };
  }

  try {
    const link = await prisma.qrLink.findUnique({ where: { id } });
    if (!link || link.userId !== user.id) {
      return { message: 'Link not found or access denied.' };
    }

    await prisma.qrLink.update({
      where: { id },
      data: { isArchived: !link.isArchived },
    });

    revalidatePath('/');
    return { success: true };
  } catch (error) {
    return { message: 'Database error: Failed to toggle archive state.' };
  }
}

export async function deleteLink(id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { message: 'You must be signed in to delete links.' };
  }

  try {
    const link = await prisma.qrLink.findUnique({ where: { id } });
    if (!link || link.userId !== user.id) {
      return { message: 'Link not found or access denied.' };
    }

    await prisma.qrLink.delete({ where: { id } });
    revalidatePath('/');
    return { success: true };
  } catch (error) {
    return { message: 'Database error: Failed to delete link.' };
  }
}

export async function checkDestinationHealth(url: string): Promise<{ ok: boolean; status?: number; error?: string }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: controller.signal,
      redirect: 'follow',
    });
    clearTimeout(timeout);

    // 200-399 are live.
    // 403 / 429 from platforms like Google Scholar or Cloudflare indicate automated crawler blocks, but are live for real visitors
    const isBotProtected = res.status === 403 || res.status === 429;
    const ok = (res.status >= 200 && res.status < 400) || isBotProtected;

    return {
      ok,
      status: res.status,
      error: isBotProtected ? 'Bot Shield Active (Live for Visitors)' : undefined,
    };
  } catch (error: any) {
    return {
      ok: false,
      error: error.name === 'AbortError' ? 'Timeout (6s)' : 'Host unreachable',
    };
  }
}

