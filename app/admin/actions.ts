'use server';

import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { AdminPromoConfig, DEFAULT_PROMO_CONFIG } from '@/lib/promo';
import { APP_URL } from '@/lib/config';
import { TIER_CONFIGS } from '@/lib/ai/flags';

async function verifyAdmin() {
  const user = await getCurrentUser();
  const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
  if (!user || user.email.toLowerCase() !== adminEmail) {
    throw new Error('Unauthorized: Super-Admin sovereignty required.');
  }
  return user;
}

export interface SystemSovereigntyConfig {
  aiGatewayMode: 'neon' | 'openai' | 'gemini' | 'heuristic_offline';
  maintenanceMode: boolean;
  announcementBanner: string | null;
  globalScanLogging: boolean;
}

const DEFAULT_CONFIG: SystemSovereigntyConfig = {
  aiGatewayMode: 'neon',
  maintenanceMode: false,
  announcementBanner: null,
  globalScanLogging: true,
};

export async function adminGetSystemConfig(): Promise<SystemSovereigntyConfig> {
  await verifyAdmin();
  try {
    const record = await prisma.aiCache.findUnique({
      where: { key: 'system_sovereignty_config' },
    });
    if (record && record.value) {
      return { ...DEFAULT_CONFIG, ...(record.value as any) };
    }
  } catch (e) {
    console.warn('[adminGetSystemConfig] Failed to read config:', e);
  }
  return DEFAULT_CONFIG;
}

export async function adminSaveSystemConfig(config: Partial<SystemSovereigntyConfig>) {
  const admin = await verifyAdmin();
  const current = await adminGetSystemConfig();
  const updated: SystemSovereigntyConfig = { ...current, ...config };

  await prisma.aiCache.upsert({
    where: { key: 'system_sovereignty_config' },
    create: {
      key: 'system_sovereignty_config',
      value: updated as any,
      expiresAt: new Date(Date.now() + 3650 * 24 * 60 * 60 * 1000), // 10 years
    },
    update: {
      value: updated as any,
      expiresAt: new Date(Date.now() + 3650 * 24 * 60 * 60 * 1000),
    },
  });

  await logAdminAction(admin.email, 'Updated System Sovereignty Configuration', JSON.stringify(config));
  revalidatePath('/admin');
  revalidatePath('/');
  revalidatePath('/pricing');
  return { success: true, config: updated };
}

export async function adminUpdateUserTier(userId: string, newTier: string) {
  const admin = await verifyAdmin();
  const validTiers = ['free', 'pro', 'plus', 'ultra', 'enterprise'];
  if (!validTiers.includes(newTier.toLowerCase())) {
    throw new Error('Invalid tier specified.');
  }

  const normalizedTier = newTier.toLowerCase();
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { tier: normalizedTier },
  });

  const nextLimitUsd =
    normalizedTier === 'enterprise'
      ? 50.0
      : (TIER_CONFIGS[normalizedTier]?.monthlyLimitUsd ?? TIER_CONFIGS.free.monthlyLimitUsd);

  await prisma.aiCredit.upsert({
    where: { userId },
    create: {
      userId,
      monthlyLimitUsd: nextLimitUsd,
      usedThisMonth: 0,
      resetAt: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1),
    },
    update: {
      monthlyLimitUsd: nextLimitUsd,
    },
  });

  await logAdminAction(admin.email, `Elevated user ${updatedUser.email} to tier: ${newTier.toUpperCase()}`);
  revalidatePath('/admin');
  return { success: true };
}

export async function adminSetUserAiLimit(userId: string, monthlyLimitUsd: number) {
  const admin = await verifyAdmin();
  if (!Number.isFinite(monthlyLimitUsd) || monthlyLimitUsd < 0) {
    throw new Error('Monthly AI limit must be a non-negative finite number.');
  }

  await prisma.aiCredit.upsert({
    where: { userId },
    create: {
      userId,
      monthlyLimitUsd,
      usedThisMonth: 0,
      resetAt: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1),
    },
    update: {
      monthlyLimitUsd,
    },
  });

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  await logAdminAction(admin.email, `Set monthly AI compute limit for ${user?.email} to $${monthlyLimitUsd}`);
  revalidatePath('/admin');
  return { success: true };
}

export async function adminResetAiCredit(userId: string) {
  const admin = await verifyAdmin();
  const userRecord = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, tier: true },
  });
  const tierKey = (userRecord?.tier || 'free').toLowerCase();
  const tierLimit =
    tierKey === 'enterprise'
      ? 50.0
      : (TIER_CONFIGS[tierKey]?.monthlyLimitUsd ?? TIER_CONFIGS.free.monthlyLimitUsd);

  await prisma.aiCredit.upsert({
    where: { userId },
    update: { usedThisMonth: 0 },
    create: {
      userId,
      usedThisMonth: 0,
      monthlyLimitUsd: tierLimit,
      resetAt: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1),
    },
  });

  await logAdminAction(admin.email, `Reset monthly AI credit consumption to $0 for ${userRecord?.email}`);
  revalidatePath('/admin');
  return { success: true };
}

export async function adminForceVerifyDomain(domainId: string) {
  const admin = await verifyAdmin();

  const domain = await prisma.customDomain.update({
    where: { id: domainId },
    data: { status: 'verified' },
    include: { user: { select: { email: true } } },
  });

  await logAdminAction(admin.email, `Force-Verified custom domain: ${domain.domain} for ${domain.user.email}`);
  revalidatePath('/admin');
  return { success: true, domain: domain.domain };
}

export async function adminInspectUserLinks(userId: string) {
  await verifyAdmin();

  const links = await prisma.qrLink.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      shortCode: true,
      destinationUrl: true,
      label: true,
      type: true,
      scanCount: true,
      lastScannedAt: true,
      createdAt: true,
      isArchived: true,
    },
  });

  return links;
}

export async function adminGetAuditLogs(): Promise<Array<{ adminEmail: string; action: string; details?: string; timestamp: string }>> {
  await verifyAdmin();
  try {
    const record = await prisma.aiCache.findUnique({
      where: { key: 'admin_audit_trail_log' },
    });
    if (record && record.value && Array.isArray(record.value)) {
      return record.value as any;
    }
  } catch (e) {}
  return [];
}

async function logAdminAction(adminEmail: string, action: string, details?: string) {
  try {
    const existing = await prisma.aiCache.findUnique({
      where: { key: 'admin_audit_trail_log' },
    });
    const logs: any[] = existing && Array.isArray(existing.value) ? existing.value : [];
    logs.unshift({
      adminEmail,
      action,
      details,
      timestamp: new Date().toISOString(),
    });
    const trimmed = logs.slice(0, 50); // Keep last 50 actions

    await prisma.aiCache.upsert({
      where: { key: 'admin_audit_trail_log' },
      create: {
        key: 'admin_audit_trail_log',
        value: trimmed as any,
        expiresAt: new Date(Date.now() + 3650 * 24 * 60 * 60 * 1000),
      },
      update: {
        value: trimmed as any,
        expiresAt: new Date(Date.now() + 3650 * 24 * 60 * 60 * 1000),
      },
    });
  } catch (e) {
    console.warn('[logAdminAction] Failed to log audit:', e);
  }
}

export async function adminGetTelemetryAction(timeframe: '24h' | '7d' | '30d' | 'all' = '7d') {
  await verifyAdmin();
  const { getAdminTelemetry } = await import('@/lib/analytics/adminTelemetry');
  return getAdminTelemetry(timeframe);
}

export async function adminDeactivateUserAccount(targetUserId: string) {
  const admin = await verifyAdmin();
  if (admin.id === targetUserId) {
    throw new Error('Cannot deactivate your own Super-Admin account.');
  }

  const { deactivateAccountPreservingMetrics } = await import('@/lib/user/deleteAccount');
  const result = await deactivateAccountPreservingMetrics(targetUserId);

  await logAdminAction(
    admin.email,
    `Deactivated user account for ${result.deletedEmail}`,
    `Soft deactivation: decoupled ${result.linksAnonymized} links (userId: null) and preserved platform telemetry`
  );

  revalidatePath('/admin');
  return { success: true, ...result };
}

export async function adminReactivateUserAccount(targetUserId: string) {
  const admin = await verifyAdmin();
  const { reactivateAccount } = await import('@/lib/user/deleteAccount');
  const result = await reactivateAccount(targetUserId);

  await logAdminAction(
    admin.email,
    `Reactivated user account for ${result.reactivatedEmail}`,
    `Restored active status and re-attached ${result.linksRestored} QR destinations`
  );

  revalidatePath('/admin');
  return { success: true, ...result };
}

export async function adminPurgeUserAccount(targetUserId: string) {
  const admin = await verifyAdmin();
  if (admin.id === targetUserId) {
    throw new Error('Cannot purge your own Super-Admin account.');
  }

  const { wipeUserAccountCompletely } = await import('@/lib/user/deleteAccount');
  const result = await wipeUserAccountCompletely(targetUserId);

  await logAdminAction(
    admin.email,
    `Completely wiped user account and all data for ${result.deletedEmail}`,
    `Hard wipe: permanently deleted ${result.linksWiped} links and ${result.scansWiped} scans`
  );

  revalidatePath('/admin');
  return { success: true, ...result };
}

export async function adminGetPromoConfig(): Promise<AdminPromoConfig> {
  try {
    const record = await prisma.aiCache.findUnique({
      where: { key: 'platform_promo_config' },
    });
    if (record && record.value) {
      return {
        banner: { ...DEFAULT_PROMO_CONFIG.banner, ...(record.value as any).banner },
        modal: { ...DEFAULT_PROMO_CONFIG.modal, ...(record.value as any).modal },
      };
    }
  } catch (e) {
    console.warn('[adminGetPromoConfig] Failed to read promo config:', e);
  }
  return DEFAULT_PROMO_CONFIG;
}

export async function adminSavePromoConfig(config: Partial<AdminPromoConfig>) {
  const admin = await verifyAdmin();
  const current = await adminGetPromoConfig();
  const now = Date.now();
  const updated: AdminPromoConfig = {
    banner: { ...current.banner, ...(config.banner || {}), updatedAt: now },
    modal: { ...current.modal, ...(config.modal || {}), updatedAt: now },
  };

  await prisma.aiCache.upsert({
    where: { key: 'platform_promo_config' },
    create: {
      key: 'platform_promo_config',
      value: updated as any,
      expiresAt: new Date(Date.now() + 3650 * 24 * 60 * 60 * 1000),
    },
    update: {
      value: updated as any,
      expiresAt: new Date(Date.now() + 3650 * 24 * 60 * 60 * 1000),
    },
  });

  // Workstream D / O8: Keep SiteModalConfig linked to authoritative PromoCode row
  const linkedCodeStr = (updated.modal.promoCode || '').trim().toUpperCase();
  const linkedPromo = linkedCodeStr
    ? await prisma.promoCode.findUnique({ where: { code: linkedCodeStr } }).catch(() => null)
    : null;

  await prisma.siteModalConfig
    .upsert({
      where: { slug: 'entry_promo' },
      create: {
        slug: 'entry_promo',
        enabled: Boolean(updated.modal.enabled),
        promoId: linkedPromo?.id ?? null,
        badgeTemplate: updated.modal.badgeText || '',
        headlineTemplate: updated.modal.headline || '',
        bodyTemplate: updated.modal.bodyText || '',
        ctaLabelTemplate: updated.modal.ctaText || 'Claim Discount',
        cooldownDays: Number(updated.modal.frequencyDays) || 7,
        requireEmail: Boolean(updated.modal.requireEmail),
        emailPlaceholder: updated.modal.emailPlaceholder || 'Enter your email...',
        emailButtonText: updated.modal.emailButtonText || 'Get Code',
      },
      update: {
        enabled: Boolean(updated.modal.enabled),
        promoId: linkedPromo?.id ?? null,
        badgeTemplate: updated.modal.badgeText || '',
        headlineTemplate: updated.modal.headline || '',
        bodyTemplate: updated.modal.bodyText || '',
        ctaLabelTemplate: updated.modal.ctaText || 'Claim Discount',
        cooldownDays: Number(updated.modal.frequencyDays) || 7,
        requireEmail: Boolean(updated.modal.requireEmail),
        emailPlaceholder: updated.modal.emailPlaceholder || 'Enter your email...',
        emailButtonText: updated.modal.emailButtonText || 'Get Code',
      },
    })
    .catch(() => {});

  await logAdminAction(admin.email, 'Updated Platform Promo & Banner Configuration');
  revalidatePath('/admin');
  revalidatePath('/');
  revalidatePath('/pricing');
  return { success: true, config: updated };
}

export async function adminGetPromoCodes() {
  await verifyAdmin();
  const codes = await prisma.promoCode.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return codes.map((c) => ({
    id: c.id,
    code: c.code,
    type: c.type,
    value: Number(c.value),
    appliesTo: c.appliesTo,
    billingPeriod: c.billingPeriod,
    maxRedemptions: c.maxRedemptions,
    redemptionsCount: c.redemptionsCount,
    expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
    active: c.active,
    createdAt: c.createdAt.toISOString(),
  }));
}

export async function adminCreatePromoCode(payload: {
  code: string;
  type?: string;
  value: number;
  appliesTo?: string;
  billingPeriod?: string;
  maxRedemptions?: number | null;
  expiresAt?: string | null;
}) {
  const admin = await verifyAdmin();
  const cleanCode = (payload.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleanCode) throw new Error('Valid promo code string is required.');
  if (!Number.isFinite(payload.value) || payload.value <= 0) {
    throw new Error('Discount value must be a finite number greater than 0.');
  }
  if ((payload.type || 'percent') === 'percent' && payload.value > 100) {
    throw new Error('Percentage discount cannot exceed 100%.');
  }
  const parsedExpires = payload.expiresAt
    ? new Date(payload.expiresAt.includes('T') ? payload.expiresAt : `${payload.expiresAt}T23:59:59+01:00`)
    : null;
  if (parsedExpires && Number.isNaN(parsedExpires.getTime())) {
    throw new Error('Invalid expiration date.');
  }
  const parsedMaxRedemptions = payload.maxRedemptions ? Math.floor(Number(payload.maxRedemptions)) : null;
  if (parsedMaxRedemptions !== null && (!Number.isFinite(parsedMaxRedemptions) || parsedMaxRedemptions < 1)) {
    throw new Error('Max redemptions must be a positive integer.');
  }

  const existing = await prisma.promoCode.findUnique({ where: { code: cleanCode } });
  if (existing) throw new Error(`Promo code "${cleanCode}" already exists.`);

  const created = await prisma.promoCode.create({
    data: {
      code: cleanCode,
      type: payload.type || 'percent',
      value: payload.value,
      offUsdCents: payload.type === 'fixed' ? Math.round(Number(payload.value) * 100) : null,
      appliesTo: payload.appliesTo || 'all',
      billingPeriod: payload.billingPeriod || 'both',
      maxRedemptions: parsedMaxRedemptions,
      expiresAt: parsedExpires,
      endsAt: parsedExpires,
      active: true,
    },
  });

  await logAdminAction(admin.email, `Created promo code: ${cleanCode} (${payload.value}% / $)`);
  revalidatePath('/admin');
  return { success: true, promoCode: created };
}

export async function adminTogglePromoCode(id: string, active: boolean) {
  const admin = await verifyAdmin();
  const updated = await prisma.promoCode.update({
    where: { id },
    data: { active },
  });

  await logAdminAction(admin.email, `Toggled promo code ${updated.code} active: ${active}`);
  revalidatePath('/admin');
  return { success: true, updated };
}

export async function adminDeletePromoCode(id: string) {
  const admin = await verifyAdmin();
  const deleted = await prisma.promoCode.delete({
    where: { id },
  });

  await logAdminAction(admin.email, `Deleted promo code: ${deleted.code}`);
  revalidatePath('/admin');
  return { success: true };
}

// -------------------------------------------------------------
// PLATFORM MAILING LIST (Newsletter Subscribers Sovereignty)
// -------------------------------------------------------------

export async function adminGetPlatformSubscribers(search?: string, statusFilter?: string) {
  await verifyAdmin();
  const where: any = {};
  if (statusFilter && statusFilter !== 'all') {
    where.status = statusFilter;
  }
  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { email: { contains: q, mode: 'insensitive' } },
      { firstName: { contains: q, mode: 'insensitive' } },
    ];
  }
  const subscribers = await prisma.newsletterSubscriber.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  return subscribers;
}

export async function adminAddPlatformSubscriber(payload: { email: string; firstName?: string; status?: string }) {
  const admin = await verifyAdmin();
  const email = payload.email.trim().toLowerCase();
  const crypto = await import('crypto');
  const created = await prisma.newsletterSubscriber.upsert({
    where: { email },
    create: {
      email,
      firstName: payload.firstName?.trim() || null,
      status: payload.status || 'active',
      source: 'admin',
      token: crypto.randomBytes(24).toString('hex'),
      consentAt: new Date(),
      confirmedAt: new Date(),
    },
    update: {
      firstName: payload.firstName?.trim() || undefined,
      status: payload.status || 'active',
      confirmedAt: new Date(),
    },
  });
  await logAdminAction(admin.email, `Added platform subscriber: ${email}`);
  revalidatePath('/admin');
  return { success: true, subscriber: created };
}

export async function adminUpdatePlatformSubscriber(payload: { id: string; email?: string; firstName?: string; status?: string }) {
  const admin = await verifyAdmin();
  const data: any = {};
  if (payload.email) data.email = payload.email.trim().toLowerCase();
  if (payload.firstName !== undefined) data.firstName = payload.firstName.trim() || null;
  if (payload.status) data.status = payload.status;
  const updated = await prisma.newsletterSubscriber.update({
    where: { id: payload.id },
    data,
  });
  await logAdminAction(admin.email, `Updated platform subscriber: ${updated.email}`);
  revalidatePath('/admin');
  return { success: true, subscriber: updated };
}

export async function adminDeletePlatformSubscriber(id: string) {
  const admin = await verifyAdmin();
  const deleted = await prisma.newsletterSubscriber.delete({
    where: { id },
  });
  await logAdminAction(admin.email, `Deleted platform subscriber: ${deleted.email}`);
  revalidatePath('/admin');
  return { success: true };
}

// -------------------------------------------------------------
// PLATFORM EMAIL BROADCASTS (Sovereign Platform-Wide Dispatcher)
// -------------------------------------------------------------

export interface PlatformBroadcastPayload {
  subject: string;
  bodyHtml: string;
  preheader?: string;
  testEmail?: string;
}

export async function adminSendPlatformBroadcast(payload: PlatformBroadcastPayload) {
  const admin = await verifyAdmin();
  const { subject, bodyHtml, preheader, testEmail } = payload;

  if (!subject?.trim()) throw new Error('Subject line is required.');
  if (!bodyHtml?.trim()) throw new Error('Broadcast content body is required.');

  const {
    broadcastNewsletterCampaign,
    sendEmail,
    buildBroadcastEmailHtml,
  } = await import('@/lib/email/send');

  // Handle single test email
  if (testEmail && testEmail.trim()) {
    const targetEmail = testEmail.trim().toLowerCase();
    const siteUrl = APP_URL;
    const unsubUrl = `${siteUrl}/api/newsletter/unsubscribe?token=preview_token`;

    const personalizedBody = bodyHtml
      .replace(/{{first_name}}/g, 'Admin Preview')
      .replace(/{{unsubscribe_url}}/g, unsubUrl)
      .replace(/{{site_url}}/g, siteUrl);

    const fullHtml = buildBroadcastEmailHtml({
      body: personalizedBody,
      unsubscribeUrl: unsubUrl,
      siteUrl,
      businessName: 'DynamicQR',
      isCustomerBroadcast: false,
    });

    const res = await sendEmail({
      to: targetEmail,
      subject: `[TEST PREVIEW] ${subject.trim()}`,
      html: fullHtml,
      replyTo: process.env.EMAIL_REPLY_TO || 'hello@dynamicqr.co',
      headers: {
        'List-Unsubscribe': `<${unsubUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    });

    if (!res.success) {
      throw new Error(`Test email failed: ${res.error || 'Unknown transport error'}`);
    }

    await logAdminAction(admin.email, `Sent test platform broadcast to ${targetEmail}: "${subject.trim()}"`);
    return { success: true, isTest: true, recipient: targetEmail };
  }

  // Full platform-wide broadcast to all active subscribers
  const activeCount = await prisma.newsletterSubscriber.count({
    where: { status: 'active' },
  });

  if (activeCount === 0) {
    throw new Error('No active platform subscribers found to broadcast to.');
  }

  // Create campaign record
  const campaign = await prisma.newsletterCampaign.create({
    data: {
      subject: subject.trim(),
      preheader: preheader?.trim() || null,
      bodyHtml: bodyHtml.trim(),
      status: 'sending',
    },
  });

  const result = await broadcastNewsletterCampaign({
    campaignId: campaign.id,
    subject: subject.trim(),
    bodyHtml: bodyHtml.trim(),
  });

  if (!result.success) {
    throw new Error(result.error || 'Failed to dispatch broadcast campaign');
  }

  // Persist immutable BroadcastSnapshot so admin preview & SHA-256 integrity work immediately
  try {
    const crypto = await import('node:crypto');
    const siteUrl = APP_URL;
    const sampleHtml = buildBroadcastEmailHtml({
      body: bodyHtml
        .trim()
        .replace(/{{first_name}}/g, 'there')
        .replace(/{{unsubscribe_url}}/g, `${siteUrl}/api/newsletter/unsubscribe?token=preview`)
        .replace(/{{site_url}}/g, siteUrl),
      unsubscribeUrl: `${siteUrl}/api/newsletter/unsubscribe?token=preview`,
      siteUrl,
      businessName: 'DynamicQR',
      isCustomerBroadcast: false,
    });
    const plainText = sampleHtml.replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim();
    const sha256 = crypto
      .createHash('sha256')
      .update(`${subject.trim()}\n${sampleHtml}`)
      .digest('hex');

    await prisma.broadcastSnapshot.upsert({
      where: { platformCampaignId: campaign.id },
      create: {
        campaignType: 'platform',
        platformCampaignId: campaign.id,
        subject: subject.trim(),
        preheader: preheader?.trim() || null,
        documentJson: { rawHtml: bodyHtml.trim() },
        renderedHtml: sampleHtml,
        plainText,
        assetUrls: [],
        renderVersion: 'v1',
        sha256,
        recipientCount: result.sentCount || activeCount,
      },
      update: {},
    });
  } catch (snapErr) {
    console.error('[adminSendPlatformBroadcast snapshot error]:', snapErr);
  }

  await logAdminAction(
    admin.email,
    `Dispatched platform broadcast "${subject.trim()}" to ${result.sentCount} active subscribers via ${result.provider}`
  );
  revalidatePath('/admin');

  return {
    success: true,
    campaignId: campaign.id,
    sentCount: result.sentCount,
    provider: result.provider,
  };
}

export async function adminGetPlatformBroadcasts() {
  await verifyAdmin();
  const campaigns = await prisma.newsletterCampaign.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return campaigns;
}

export async function adminDeletePlatformCampaign(id: string) {
  const admin = await verifyAdmin();
  await prisma.newsletterCampaign.delete({
    where: { id },
  });
  await logAdminAction(admin.email, `Deleted platform campaign: ${id}`);
  revalidatePath('/admin');
  return { success: true };
}

export interface PlatformAbuseReport {
  id: string;
  targetType: string;
  targetSlug: string;
  targetTitle: string;
  targetUrl: string;
  reason: string;
  details?: string;
  reporterIp?: string;
  timestamp: string;
  status: 'pending' | 'reviewed' | 'dismissed';
}

export async function adminGetReports(): Promise<PlatformAbuseReport[]> {
  await verifyAdmin();
  try {
    const record = await prisma.aiCache.findUnique({
      where: { key: 'platform_abuse_reports' },
    });
    if (record && record.value && Array.isArray(record.value)) {
      return record.value as any;
    }
  } catch (e) {
    console.warn('[adminGetReports] Error fetching reports:', e);
  }
  return [];
}

export async function adminUpdateReportStatus(
  reportId: string,
  newStatus: 'pending' | 'reviewed' | 'dismissed'
) {
  const admin = await verifyAdmin();
  try {
    const record = await prisma.aiCache.findUnique({
      where: { key: 'platform_abuse_reports' },
    });
    const reports: PlatformAbuseReport[] = record && Array.isArray(record.value) ? (record.value as any) : [];
    const updated = reports.map((r) => (r.id === reportId ? { ...r, status: newStatus } : r));

    await prisma.aiCache.upsert({
      where: { key: 'platform_abuse_reports' },
      create: {
        key: 'platform_abuse_reports',
        value: updated as any,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
      update: {
        value: updated as any,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
    });

    await logAdminAction(admin.email, `Report ${reportId} marked as ${newStatus}`);
    revalidatePath('/admin');
    return { success: true };
  } catch (e: any) {
    return { error: e.message || 'Failed to update report status.' };
  }
}

export async function adminInspectUserAssets(userId: string) {
  await verifyAdmin();

  const [user, links, microSaasItems, ownedWorkspaces, freePublishLedger, subscription, activeGraceWindow] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, name: true, tier: true },
      }),
      prisma.qrLink.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          shortCode: true,
          destinationUrl: true,
          label: true,
          type: true,
          scanCount: true,
          lastScannedAt: true,
          createdAt: true,
          isArchived: true,
        },
      }),
      prisma.microSaasItem.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          type: true,
          slug: true,
          title: true,
          active: true,
          publicationState: true,
          scansCount: true,
          frozenAt: true,
          frozenReason: true,
          isArchived: true,
          spec: true,
          updatedAt: true,
          createdAt: true,
        },
      }),
      prisma.workspace.findMany({
        where: { ownerId: userId },
        select: { id: true },
      }),
      prisma.freePublishLedger.findUnique({
        where: { userId },
      }),
      prisma.subscription.findUnique({
        where: { userId },
        select: {
          id: true,
          provider: true,
          planId: true,
          interval: true,
          currency: true,
          status: true,
          currentPeriodStart: true,
          currentPeriodEnd: true,
          cancelAtPeriodEnd: true,
          scheduledDowngradePlan: true,
        },
      }),
      prisma.graceWindow.findFirst({
        where: { userId, status: 'active' },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

  const workspaceIds = ownedWorkspaces.map((w) => w.id);
  const pages = await prisma.page.findMany({
    where:
      workspaceIds.length > 0
        ? { OR: [{ createdById: userId }, { workspaceId: { in: workspaceIds } }] }
        : { createdById: userId },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      kind: true,
      title: true,
      slug: true,
      publicationState: true,
      firstPublishedAt: true,
      freeEndsAt: true,
      extensionEndsAt: true,
      extensionUsed: true,
      pausedAt: true,
      archivedAt: true,
      views30dCache: true,
      updatedAt: true,
    },
  });

  return {
    user,
    links,
    microSaasItems: microSaasItems.map((item) => {
      const lc = ((item.spec as any)?.lifecycle || null) as {
        state?: string;
        freeEndsAt?: string | null;
        extensionEndsAt?: string | null;
        extensionUsed?: boolean;
        pausedAt?: string | null;
        archivedAt?: string | null;
      } | null;
      return {
        id: item.id,
        type: item.type,
        slug: item.slug,
        title: item.title,
        active: item.active,
        publicationState: item.publicationState,
        scansCount: item.scansCount,
        frozenAt: item.frozenAt,
        frozenReason: item.frozenReason,
        isArchived: item.isArchived,
        lifecycle: lc,
        updatedAt: item.updatedAt,
        createdAt: item.createdAt,
      };
    }),
    pages,
    freePublishLedger,
    subscription,
    activeGraceWindow,
  };
}

export async function adminExtendUserVisibility(
  userId: string,
  days: number,
  target: 'all' | 'microsaas' | 'pages' | 'grace' | 'ledger' = 'all'
) {
  const admin = await verifyAdmin();
  const { validateExtendDays, computeExtendedDate, extendMicroSaasLifecycleSpec, GRACE_RETENTION_DAYS } =
    await import('@/lib/admin/visibility');

  const validDays = validateExtendDays(days);
  const now = new Date();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user) throw new Error('Customer not found.');

  let ledgerExtendedTo: string | null = null;
  let microSaasUpdated = 0;
  let pagesUpdated = 0;
  let graceUpdated = 0;

  if (target === 'all' || target === 'ledger') {
    const existingLedger = await prisma.freePublishLedger.findUnique({ where: { userId } });
    const nextEnd = computeExtendedDate(
      existingLedger?.extensionEndsAt || existingLedger?.freeEndsAt || null,
      now,
      validDays
    );
    await prisma.freePublishLedger.upsert({
      where: { userId },
      create: {
        userId,
        trialItemKind: 'menu',
        firstPublishedAt: now,
        freeEndsAt: nextEnd,
        extensionUsed: true,
        extensionGrantedAt: now,
        extensionSource: 'admin',
        extensionEndsAt: nextEnd,
      },
      update: {
        extensionUsed: true,
        extensionGrantedAt: now,
        extensionSource: 'admin',
        extensionEndsAt: nextEnd,
      },
    });
    ledgerExtendedTo = nextEnd.toISOString();
  }

  if (target === 'all' || target === 'microsaas') {
    const items = await prisma.microSaasItem.findMany({
      where: { userId },
      select: { id: true, spec: true },
    });
    for (const item of items) {
      const { nextSpec } = extendMicroSaasLifecycleSpec(item.spec as any, now, validDays);
      await prisma.microSaasItem.update({
        where: { id: item.id },
        data: {
          spec: nextSpec as any,
          publicationState: 'live_extension',
          active: true,
          frozenAt: null,
          frozenReason: null,
          isArchived: false,
        },
      });
      microSaasUpdated += 1;
    }
  }

  if (target === 'all' || target === 'pages') {
    const ownedWorkspaces = await prisma.workspace.findMany({
      where: { ownerId: userId },
      select: { id: true },
    });
    const workspaceIds = ownedWorkspaces.map((w) => w.id);
    const pages = await prisma.page.findMany({
      where:
        workspaceIds.length > 0
          ? { OR: [{ createdById: userId }, { workspaceId: { in: workspaceIds } }] }
          : { createdById: userId },
      select: { id: true, freeEndsAt: true, extensionEndsAt: true, firstPublishedAt: true },
    });
    for (const page of pages) {
      const nextEnd = computeExtendedDate(page.extensionEndsAt || page.freeEndsAt || null, now, validDays);
      await prisma.page.update({
        where: { id: page.id },
        data: {
          publicationState: 'live_extension',
          firstPublishedAt: page.firstPublishedAt || now,
          freeEndsAt: page.freeEndsAt || nextEnd,
          extensionEndsAt: nextEnd,
          extensionUsed: true,
          pausedAt: null,
          archivedAt: null,
        },
      });
      pagesUpdated += 1;
    }
  }

  if (target === 'all' || target === 'grace') {
    const activeGrace = await prisma.graceWindow.findFirst({
      where: { userId, status: 'active' },
      orderBy: { createdAt: 'desc' },
    });
    if (activeGrace) {
      const nextGraceEnd = computeExtendedDate(activeGrace.graceEndsAt, now, validDays);
      const nextRetentionEnd = new Date(nextGraceEnd.getTime() + GRACE_RETENTION_DAYS * 86_400_000);
      await prisma.graceWindow.update({
        where: { id: activeGrace.id },
        data: {
          graceEndsAt: nextGraceEnd,
          retentionEndsAt: nextRetentionEnd,
        },
      });
      graceUpdated = 1;
    }
  }

  await logAdminAction(
    admin.email,
    `Extended visibility by +${validDays} day(s) for ${user.email} (${target})`,
    JSON.stringify({ ledgerExtendedTo, microSaasUpdated, pagesUpdated, graceUpdated })
  );

  revalidatePath('/admin');
  revalidatePath('/expired');
  revalidatePath('/');

  return {
    success: true,
    days: validDays,
    target,
    ledgerExtendedTo,
    microSaasUpdated,
    pagesUpdated,
    graceUpdated,
  };
}

export async function adminToggleMicroSaasActive(itemId: string, active: boolean) {
  const admin = await verifyAdmin();
  const item = await prisma.microSaasItem.findUnique({
    where: { id: itemId },
    select: { id: true, slug: true, type: true, spec: true, userId: true },
  });
  if (!item) throw new Error('Asset not found.');

  const spec = (item.spec && typeof item.spec === 'object' ? item.spec : {}) as Record<string, any>;
  const lifecycle = (spec.lifecycle && typeof spec.lifecycle === 'object' ? spec.lifecycle : {}) as Record<string, any>;

  const updated = await prisma.microSaasItem.update({
    where: { id: itemId },
    data: {
      active,
      isArchived: active ? false : undefined,
      frozenAt: active ? null : new Date(),
      frozenReason: active ? null : 'admin_paused',
      publicationState: active ? 'live_extension' : 'paused_paywall',
      spec: {
        ...spec,
        lifecycle: {
          ...lifecycle,
          state: active ? 'live_extension' : 'paused_paywall',
          pausedAt: active ? null : new Date().toISOString(),
          archivedAt: active ? null : lifecycle.archivedAt || null,
        },
      } as any,
    },
  });

  await logAdminAction(
    admin.email,
    `${active ? 'Restored' : 'Paused'} ${item.type} asset /${item.slug} (id: ${item.id})`
  );
  revalidatePath('/admin');
  revalidatePath('/expired');
  return { success: true, active: updated.active, publicationState: updated.publicationState };
}

export async function adminSetPagePublicationState(
  pageId: string,
  state: 'live_free' | 'live_extension' | 'paused_paywall' | 'live_paid' | 'archived'
) {
  const admin = await verifyAdmin();
  const now = new Date();
  const page = await prisma.page.update({
    where: { id: pageId },
    data: {
      publicationState: state,
      pausedAt: state === 'paused_paywall' ? now : state === 'archived' ? undefined : null,
      archivedAt: state === 'archived' ? now : null,
    },
    select: { id: true, slug: true, publicationState: true },
  });

  await logAdminAction(admin.email, `Set page /p/${page.slug} state to ${state}`);
  revalidatePath('/admin');
  revalidatePath('/expired');
  return { success: true, publicationState: page.publicationState };
}
