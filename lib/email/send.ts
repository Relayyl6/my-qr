import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";
import { PLANS, PlanTier } from "@/lib/plans";
import { APP_URL } from "@/lib/config";
import { compileRichEmailBody, interpolateMergeTags } from "@/lib/email/format";

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

// 1. Create reusable Nodemailer transporter using Gmail App Password or SMTP variables
function getTransporter() {
  const gmailUser = process.env.GMAIL_USER || "yemuelinc@gmail.com";
  const gmailPass = process.env.GMAIL_APP_PASSWORD;
  const isRealGmailPass = gmailPass && gmailPass !== "placeholder_app_password" && gmailPass.trim().length > 0;

  if (isRealGmailPass) {
    return nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });
  }

  // Fallback to SMTP_HOST / SMTP_USER / SMTP_PASS if provided in .env
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const secure = process.env.SMTP_SECURE === "true" || port === 465;

  if (host && user && pass) {
    return nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user,
        pass,
      },
    });
  }

  return null;
}

/**
 * Tracks Gmail daily volume to prevent account suspension (>500/day hard Google cap).
 * Queries NewsletterCampaigns and CustomerMailCampaigns sent today via Gmail.
 */
export async function getGmailSentTodayCount(): Promise<number> {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [platformCampaigns, customerCampaigns] = await Promise.all([
      prisma.newsletterCampaign.findMany({
        where: {
          sentVia: "gmail",
          sentAt: { gte: startOfDay },
        },
        select: { recipientCount: true },
      }),
      prisma.customerMailCampaign.findMany({
        where: {
          status: "sent",
          sentAt: { gte: startOfDay },
        },
        select: { sentCount: true },
      }),
    ]);

    const platformTotal = platformCampaigns.reduce((sum, c) => sum + (c.recipientCount || 0), 0);
    const customerTotal = customerCampaigns.reduce((sum, c) => sum + (c.sentCount || 0), 0);

    return platformTotal + customerTotal;
  } catch (err) {
    console.error("[Email Quota Tracker] Error calculating Gmail daily volume:", err);
    return 0;
  }
}

/**
 * Sends a single transactional or test email.
 */
export async function sendEmail({
  to,
  subject,
  html,
  text,
  replyTo,
  headers,
}: EmailPayload): Promise<{ success: boolean; id?: string; error?: string }> {
  const from = process.env.EMAIL_FROM || process.env.SMTP_FROM || '"DynamicQR" <hello@dynamicqr.co>';
  const defaultReplyTo = replyTo || process.env.EMAIL_REPLY_TO || "hello@dynamicqr.co";
  const transporter = getTransporter();

  // If SMTP is not yet configured with active credentials, log cleanly for dev and test
  if (!transporter) {
    console.info(`[Nodemailer - Dev/Mock Dispatch]`);
    console.info(`  From: ${from}`);
    console.info(`  Reply-To: ${defaultReplyTo}`);
    console.info(`  To: ${to}`);
    console.info(`  Subject: "${subject}"`);
    console.info(`  Notice: Set GMAIL_APP_PASSWORD in .env to send real emails via Gmail.`);
    return { success: true, id: `mock_email_${Date.now()}` };
  }

  try {
    const info = await transporter.sendMail({
      from,
      replyTo: defaultReplyTo,
      to,
      subject,
      text: text || html.replace(/<[^>]*>?/gm, ""),
      html,
      headers: headers || {},
    });

    console.info(`[Nodemailer] Email dispatched to ${to}. MessageId: ${info.messageId}`);
    return { success: true, id: info.messageId };
  } catch (error: any) {
    console.error("[Nodemailer Send Error]:", error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Builds HTML template for immediate Customer Mailing List Subscription (no confirmation click required).
 * Carries customer's business name and content, with stout "Powered by Dynamic QR" mention (NO link to our platform).
 */
export function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Shared clean editorial email wrapper tested for Gmail, Apple Mail, and Outlook.
 */
export function renderEmailLayout({
  brandName = "DynamicQR",
  eyebrow,
  title,
  preheader,
  bodyHtml,
  ctaLabel,
  ctaUrl,
  footerHtml,
  accentColor = "#2F6B4F",
}: {
  brandName?: string;
  eyebrow?: string;
  title?: string;
  preheader?: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerHtml: string;
  accentColor?: string;
}): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  ${title ? `<title>${escapeEmailHtml(title)}</title>` : ""}
</head>
<body style="margin:0;padding:0;background-color:#F3F4F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;color:#11140F;">
  ${
    preheader
      ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeEmailHtml(preheader)}</div>`
      : ""
  }
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F3F4F1;">
    <tr>
      <td align="center" style="padding:32px 14px;">
        <table role="presentation" width="580" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;width:100%;background-color:#FFFFFF;border:1px solid #E4E6E0;border-radius:16px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:22px 28px 18px;border-bottom:1px solid #ECEEE9;background-color:#FFFFFF;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <span style="display:inline-block;width:8px;height:8px;border-radius:999px;background-color:${/^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : '#2F6B4F'};vertical-align:middle;margin-right:8px;"></span>
                    <span style="font-size:15px;font-weight:700;letter-spacing:-0.01em;color:#11140F;vertical-align:middle;">${escapeEmailHtml(brandName)}</span>
                  </td>
                  ${
                    eyebrow
                      ? `<td align="right" style="vertical-align:middle;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${/^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : '#2F6B4F'};">${escapeEmailHtml(eyebrow)}</td>`
                      : ""
                  }
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding:28px 28px 26px;font-size:15px;line-height:1.65;color:#374151;">
              ${
                title
                  ? `<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;font-weight:700;letter-spacing:-0.02em;color:#11140F;">${escapeEmailHtml(title)}</h1>`
                  : ""
              }
              ${bodyHtml}
              ${
                ctaLabel && ctaUrl
                  ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;">
                      <tr>
                        <td style="border-radius:10px;background-color:#11140F;">
                          <a href="${escapeEmailHtml(ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;">
                            ${escapeEmailHtml(ctaLabel)} &rarr;
                          </a>
                        </td>
                      </tr>
                    </table>`
                  : ""
              }
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:18px 28px;background-color:#FAFAF8;border-top:1px solid #ECEEE9;font-size:12px;line-height:1.6;color:#6B7280;">
              ${footerHtml}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Builds HTML template for immediate Customer Mailing List Subscription (no confirmation click required).
 * Carries customer's business name and content, with clean "Powered by Dynamic QR" footer.
 */
export function buildCustomerSubscriptionConfirmedEmailHtml({
  businessName,
  unsubscribeUrl,
  firstName,
}: {
  businessName: string;
  unsubscribeUrl: string;
  firstName?: string;
}): string {
  const greeting = firstName ? `Hi ${escapeEmailHtml(firstName)},` : "Hello,";
  return renderEmailLayout({
    brandName: businessName,
    eyebrow: "Subscribed",
    title: "You are on the list",
    preheader: `Confirmed subscription to ${businessName}`,
    bodyHtml: `
      <p style="margin:0 0 14px;color:#374151;">
        ${greeting} thanks for signing up for updates from <strong>${escapeEmailHtml(businessName)}</strong>.
      </p>
      <p style="margin:0;color:#6B7280;font-size:14px;">
        Your email is confirmed. We will only send curated updates, announcements, and relevant offers.
      </p>
    `,
    footerHtml: `
      <div style="font-weight:600;color:#374151;margin-bottom:4px;">
        Powered by <a href="${APP_URL}" target="_blank" rel="noopener noreferrer" style="color:#11140F;text-decoration:underline;">Dynamic QR</a>
      </div>
      You received this confirmation because you subscribed to ${escapeEmailHtml(businessName)}. &middot;
      <a href="${unsubscribeUrl}" style="color:#6B7280;text-decoration:underline;">Unsubscribe</a>
    `,
  });
}

/**
 * Builds HTML template for Newsletter Double Opt-In Verification (Legacy fallback)
 */
export function buildDoubleOptInEmailHtml({
  unsubscribeUrl,
  businessName = "DynamicQR",
}: {
  confirmUrl: string;
  unsubscribeUrl: string;
  siteUrl?: string;
  businessName?: string;
  businessAddress?: string;
}): string {
  return buildCustomerSubscriptionConfirmedEmailHtml({
    businessName,
    unsubscribeUrl,
  });
}

/**
 * Builds clean 580px editorial layout for broadcast campaigns.
 */
export function buildBroadcastEmailHtml({
  body,
  unsubscribeUrl,
  siteUrl = APP_URL,
  businessName = "DynamicQR",
  businessAddress = "San Francisco, CA & Lagos, NG",
  showPoweredBy = false,
  isCustomerBroadcast = false,
}: {
  body: string;
  unsubscribeUrl: string;
  siteUrl?: string;
  businessName?: string;
  businessAddress?: string;
  showPoweredBy?: boolean;
  isCustomerBroadcast?: boolean;
}): string {
  const isCustomer = isCustomerBroadcast || showPoweredBy || (businessName !== "DynamicQR" && businessName !== "");

  return renderEmailLayout({
    brandName: businessName || "DynamicQR",
    eyebrow: isCustomer ? "Update" : "Newsletter",
    bodyHtml: `<div style="font-size:15px;line-height:1.68;color:#1F2937;">${body}</div>`,
    footerHtml: isCustomer
      ? `<div style="font-weight:600;color:#374151;margin-bottom:4px;">
           Powered by <a href="${APP_URL}" target="_blank" rel="noopener noreferrer" style="color:#11140F;text-decoration:underline;">Dynamic QR</a>
         </div>
         Sent by ${escapeEmailHtml(businessName)}. &middot; <a href="${unsubscribeUrl}" style="color:#6B7280;text-decoration:underline;">Unsubscribe</a>`
      : `Sent by <a href="${siteUrl}" style="color:#374151;text-decoration:underline;">DynamicQR</a> (${escapeEmailHtml(businessAddress)}). &middot; <a href="${unsubscribeUrl}" style="color:#6B7280;text-decoration:underline;">Unsubscribe</a>`,
  });
}

/**
 * Pre-built clean editorial templates for Customer Mailing Lists
 */
export const PREBUILT_EMAIL_TEMPLATES = {
  modern_welcome: {
    name: "Modern Welcome Letter",
    subject: "Welcome to {{list_name}}",
    body: `<h2 style="font-size:21px;color:#11140F;margin:0 0 12px;font-weight:700;letter-spacing:-0.02em;">Welcome to {{list_name}}</h2>
<p style="color:#374151;font-size:15px;line-height:1.65;margin:0 0 14px;">
  Hi {{first_name}}, thank you for connecting with us. You're all set to hear about new releases, seasonal updates, and private invitations.
</p>
<p style="color:#6B7280;font-size:14px;line-height:1.6;margin:0 0 22px;">
  Feel free to reply directly to this message anytime if we can help with anything.
</p>
<div>
  <a href="{{site_url}}" style="display:inline-block;background:#11140F;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:11px 20px;border-radius:10px;">
    Visit Storefront &rarr;
  </a>
</div>`,
  },
  promotional_sale: {
    name: "Seasonal Offer",
    subject: "A private offer from {{list_name}}",
    body: `<h2 style="font-size:21px;color:#11140F;margin:0 0 12px;font-weight:700;letter-spacing:-0.02em;">A thank-you gift for our subscribers</h2>
<p style="color:#374151;font-size:15px;line-height:1.65;margin:0 0 18px;">
  Hi {{first_name}}, enjoy 20% off on your next order with the code below:
</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7F8F5;border:1px solid #E4E6E0;border-radius:12px;margin:0 0 18px;">
  <tr>
    <td align="center" style="padding:18px 16px;">
      <div style="font-size:11px;color:#2F6B4F;text-transform:uppercase;font-weight:700;letter-spacing:0.08em;margin-bottom:6px;">Subscriber Code</div>
      <div style="font-size:22px;color:#11140F;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:700;letter-spacing:0.12em;">VIPGUEST20</div>
    </td>
  </tr>
</table>
<p style="color:#6B7280;font-size:13.5px;line-height:1.55;margin:0;">Valid through the end of this week.</p>`,
  },
  event_invite: {
    name: "Private Event Invitation",
    subject: "You're invited — {{list_name}}",
    body: `<h2 style="font-size:21px;color:#11140F;margin:0 0 12px;font-weight:700;letter-spacing:-0.02em;">Join us this Friday</h2>
<p style="color:#374151;font-size:15px;line-height:1.65;margin:0 0 18px;">
  Hi {{first_name}}, we're hosting a private session for our community members and would love to see you there.
</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7F8F5;border:1px solid #E4E6E0;border-radius:12px;margin:0 0 22px;">
  <tr>
    <td style="padding:16px 18px;font-size:14px;color:#374151;line-height:1.6;">
      <div style="margin-bottom:6px;"><strong style="color:#11140F;">When:</strong> Friday at 7:00 PM</div>
      <div><strong style="color:#11140F;">Where:</strong> Main Venue Hall</div>
    </td>
  </tr>
</table>
<div>
  <a href="{{site_url}}" style="display:inline-block;background:#2F6B4F;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:11px 20px;border-radius:10px;">
    Confirm Attendance &rarr;
  </a>
</div>`,
  },
  weekly_digest: {
    name: "Clean Digest",
    subject: "Updates from {{list_name}}",
    body: `<h2 style="font-size:21px;color:#11140F;margin:0 0 12px;font-weight:700;letter-spacing:-0.02em;">This week's highlights</h2>
<p style="color:#374151;font-size:15px;line-height:1.65;margin:0 0 18px;">
  Hi {{first_name}}, a quick look at what's new with us:
</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #ECEEE9;margin:0 0 18px;">
  <tr>
    <td style="padding:14px 0;border-bottom:1px solid #ECEEE9;">
      <div style="font-size:14.5px;font-weight:700;color:#11140F;margin-bottom:3px;">1. New seasonal additions</div>
      <div style="font-size:14px;color:#4B5563;line-height:1.55;">Freshly curated items are now live in our catalog.</div>
    </td>
  </tr>
  <tr>
    <td style="padding:14px 0;border-bottom:1px solid #ECEEE9;">
      <div style="font-size:14.5px;font-weight:700;color:#11140F;margin-bottom:3px;">2. Extended weekend hours</div>
      <div style="font-size:14px;color:#4B5563;line-height:1.55;">Open until 11:00 PM starting this Saturday.</div>
    </td>
  </tr>
</table>
<p style="color:#6B7280;font-size:13.5px;line-height:1.55;margin:0;">Have questions or requests? Reply directly to this email anytime.</p>`,
  },
};

/**
 * Dispatches welcome / subscription confirmed email to a new platform subscriber.
 */
export async function sendPlatformSubscriptionConfirmedEmail({
  email,
  token,
}: {
  email: string;
  token: string;
}): Promise<{ success: boolean; error?: string }> {
  const unsubscribeUrl = `${APP_URL}/api/newsletter/unsubscribe?token=${token}`;

  const html = renderEmailLayout({
    brandName: "DynamicQR",
    eyebrow: "Newsletter",
    title: "Welcome to DynamicQR updates",
    preheader: "Product updates and smart routing notes from DynamicQR",
    bodyHtml: `
      <p style="margin:0 0 14px;color:#374151;">
        You're subscribed to DynamicQR product notes, edge routing improvements, and major feature releases.
      </p>
      <p style="margin:0;color:#6B7280;font-size:14px;">
        We send concise updates only when there is something genuinely useful to share.
      </p>
    `,
    ctaLabel: "Explore Platform Tour",
    ctaUrl: `${APP_URL}/product-tour?tour=true`,
    footerHtml: `Sent to ${escapeEmailHtml(email)} &middot; <a href="${unsubscribeUrl}" style="color:#6B7280;text-decoration:underline;">Unsubscribe</a>`,
  });

  return await sendEmail({
    to: email,
    subject: "Welcome to DynamicQR",
    html,
    headers: {
      "List-Unsubscribe": `<${unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });
}

/**
 * Dispatches double opt-in confirmation email to a new subscriber (legacy fallback).
 */
export async function sendDoubleOptInEmail({
  email,
  token,
}: {
  email: string;
  token: string;
}): Promise<{ success: boolean; error?: string }> {
  return await sendPlatformSubscriptionConfirmedEmail({ email, token });
}

/**
 * Broadcasts Platform Newsletter strictly via Gmail Nodemailer:
 * - Stays strictly within Gmail's 500/day limit (with a 490 safe ceiling)
 * - Emits List-Unsubscribe & List-Unsubscribe-Post headers
 * - Logs per-recipient delivery status
 */
export async function broadcastNewsletterCampaign({
  campaignId,
  subject,
  bodyHtml,
  siteUrl = APP_URL,
}: {
  campaignId: string;
  subject: string;
  bodyHtml: string;
  siteUrl?: string;
}): Promise<{
  success: boolean;
  sentCount: number;
  provider: "gmail";
  error?: string;
}> {
  const subscribers = await prisma.newsletterSubscriber.findMany({
    where: { status: "active" },
    select: { id: true, email: true, token: true, firstName: true },
  });

  if (subscribers.length === 0) {
    return { success: true, sentCount: 0, provider: "gmail" };
  }

  // Gmail Daily Cap Enforcement (Max 490/day rolling ceiling)
  const sentToday = await getGmailSentTodayCount();
  const GMAIL_DAILY_CEILING = 490;

  if (sentToday + subscribers.length > GMAIL_DAILY_CEILING) {
    const remainingQuota = Math.max(0, GMAIL_DAILY_CEILING - sentToday);
    return {
      success: false,
      sentCount: 0,
      provider: "gmail",
      error: `Gmail daily sending limit reached (${sentToday}/500 sent today). Remaining capacity today is ${remainingQuota} recipients. Please send later or reduce recipient count to protect your Gmail account.`,
    };
  }

  let sentCount = 0;
  const recipientLogs: { email: string; status: 'sent' | 'failed'; error?: string; sentAt: string }[] = [];

  const compiledTemplateHtml = compileRichEmailBody(bodyHtml);
  const nowDateStr = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const currentYear = String(new Date().getUTCFullYear());

  for (const subscriber of subscribers) {
    const unsubUrl = `${siteUrl}/api/newsletter/unsubscribe?token=${subscriber.token}`;
    const mergeVars = {
      first_name: subscriber.firstName || "there",
      email: subscriber.email,
      unsubscribe_url: unsubUrl,
      site_url: siteUrl,
      date: nowDateStr,
      year: currentYear,
    };
    const personalizedSubject = interpolateMergeTags(subject, mergeVars, { escapeHtml: false });
    const personalizedBody = interpolateMergeTags(compiledTemplateHtml, mergeVars, { escapeHtml: true });

    const fullHtml = buildBroadcastEmailHtml({
      body: personalizedBody,
      unsubscribeUrl: unsubUrl,
      siteUrl,
      businessName: "DynamicQR",
      isCustomerBroadcast: false,
    });

    const res = await sendEmail({
      to: subscriber.email,
      subject: personalizedSubject,
      html: fullHtml,
      replyTo: process.env.EMAIL_REPLY_TO || "hello@dynamicqr.co",
      headers: {
        "List-Unsubscribe": `<${unsubUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });

    if (res.success) {
      sentCount++;
      recipientLogs.push({ email: subscriber.email, status: 'sent', sentAt: new Date().toISOString() });
    } else {
      recipientLogs.push({ email: subscriber.email, status: 'failed', error: res.error, sentAt: new Date().toISOString() });
    }
  }

  await prisma.newsletterCampaign.update({
    where: { id: campaignId },
    data: {
      status: sentCount === 0 && subscribers.length > 0 ? "failed" : "sent",
      sentAt: new Date(),
      recipientCount: sentCount,
      recipients: recipientLogs,
      sentVia: "gmail",
    },
  });

  return { success: sentCount > 0 || subscribers.length === 0, sentCount, provider: "gmail" };
}

/**
 * Broadcasts Customer Mailing List campaign strictly via Gmail Nodemailer:
 * - Free tier: max 10 contacts, Pro: 50, Plus: 100, Ultra: 500 (Gmail ceiling)
 * - Checks daily Gmail 490 ceiling across the entire system
 * - Adds stout "Powered by Dynamic QR" footer without links to platform
 * - Saves each broadcast with recipient log details
 */
export async function broadcastCustomerMailCampaign({
  userId,
  listId,
  subject,
  bodyHtml,
  siteUrl = APP_URL,
}: {
  userId: string;
  listId: string;
  subject: string;
  bodyHtml: string;
  siteUrl?: string;
}): Promise<{
  success: boolean;
  sentCount: number;
  error?: string;
}> {
  // 1. Fetch user & verify tier entitlements
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, tier: true, name: true },
  });

  if (!user) {
    return { success: false, sentCount: 0, error: "User not found" };
  }

  const userTier = (user.tier || "free").toLowerCase() as PlanTier;
  const entitlements = PLANS[userTier] || PLANS.free;

  // 2. Fetch list & active contacts
  const list = await prisma.customerMailList.findFirst({
    where: { id: listId, userId },
    include: {
      contacts: {
        where: { status: "active" },
        take: entitlements.subscribers_max,
      },
    },
  });

  if (!list) {
    return { success: false, sentCount: 0, error: "Mailing list not found" };
  }

  if (list.contacts.length === 0) {
    return { success: false, sentCount: 0, error: "No active contacts found in this list" };
  }

  // 3. Monthly campaign frequency check per tier
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const campaignsThisMonth = await prisma.customerMailCampaign.count({
    where: {
      userId,
      status: "sent",
      sentAt: { gte: startOfMonth },
    },
  });

  if (campaignsThisMonth >= entitlements.campaigns_per_month) {
    return {
      success: false,
      sentCount: 0,
      error: `Monthly campaign limit reached (${campaignsThisMonth}/${entitlements.campaigns_per_month} on ${entitlements.name} plan). Upgrade your plan to send more campaigns.`,
    };
  }

  // 4. Check global daily Gmail ceiling (490 cap)
  const sentToday = await getGmailSentTodayCount();
  const GMAIL_DAILY_CEILING = 490;

  if (sentToday + list.contacts.length > GMAIL_DAILY_CEILING) {
    const remaining = Math.max(0, GMAIL_DAILY_CEILING - sentToday);
    return {
      success: false,
      sentCount: 0,
      error: `Gmail daily capacity reached (${sentToday}/500 sent today). Remaining capacity is ${remaining}. Please try again tomorrow to protect sender reputation.`,
    };
  }

  // 5. Create campaign record
  const campaign = await prisma.customerMailCampaign.create({
    data: {
      userId,
      listId,
      subject,
      bodyHtml,
      status: "sending",
    },
  });

  let sentCount = 0;
  const recipientLogs: { email: string; status: 'sent' | 'failed'; error?: string; sentAt: string }[] = [];

  const compiledCustomerHtml = compileRichEmailBody(bodyHtml);
  const custDateStr = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const custYear = String(new Date().getUTCFullYear());

  for (const contact of list.contacts) {
    const unsubUrl = `${siteUrl}/api/mailing-lists/${listId}/unsubscribe?token=${contact.token}`;
    const mergeVars = {
      first_name: contact.firstName || "there",
      email: contact.email,
      unsubscribe_url: unsubUrl,
      list_name: list.name,
      site_url: siteUrl,
      date: custDateStr,
      year: custYear,
    };
    const personalizedSubject = interpolateMergeTags(subject, mergeVars, { escapeHtml: false });
    const personalizedBody = interpolateMergeTags(compiledCustomerHtml, mergeVars, { escapeHtml: true });

    const fullHtml = buildBroadcastEmailHtml({
      body: personalizedBody,
      unsubscribeUrl: unsubUrl,
      siteUrl,
      businessName: list.name,
      isCustomerBroadcast: true,
    });

    const res = await sendEmail({
      to: contact.email,
      subject: personalizedSubject,
      html: fullHtml,
      replyTo: user.email || process.env.EMAIL_REPLY_TO || "hello@dynamicqr.co",
      headers: {
        "List-Unsubscribe": `<${unsubUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });

    if (res.success) {
      sentCount++;
      recipientLogs.push({ email: contact.email, status: 'sent', sentAt: new Date().toISOString() });
    } else {
      recipientLogs.push({ email: contact.email, status: 'failed', error: res.error, sentAt: new Date().toISOString() });
    }
  }

  // 6. Finalize campaign record with recipient logs + immutable BroadcastSnapshot (Workstream G)
  const sampleHtml = buildBroadcastEmailHtml({
    body: interpolateMergeTags(
      compiledCustomerHtml,
      {
        first_name: "there",
        list_name: list.name,
        site_url: siteUrl,
        date: custDateStr,
        year: custYear,
      },
      { escapeHtml: true }
    ),
    unsubscribeUrl: `${siteUrl}/api/mailing-lists/${listId}/unsubscribe?token=preview`,
    siteUrl,
    businessName: list.name,
    isCustomerBroadcast: true,
  });
  const plainText = sampleHtml.replace(/<[^>]*>?/gm, " ").replace(/\s+/g, " ").trim();
  const contentHash = crypto.createHash("sha256").update(`${subject}\n${sampleHtml}\n${plainText}`).digest("hex");

  await prisma.customerMailCampaign.update({
    where: { id: campaign.id },
    data: {
      status: sentCount === 0 && list.contacts.length > 0 ? "failed" : "sent",
      sentAt: new Date(),
      sentCount,
      recipientCount: list.contacts.length,
      recipients: recipientLogs,
    },
  });

  await prisma.broadcastSnapshot
    .create({
      data: {
        customerCampaignId: campaign.id,
        campaignType: "customer",
        subject,
        documentJson: { rawHtml: bodyHtml },
        renderedHtml: sampleHtml,
        plainText,
        assetUrls: [],
        renderVersion: "v1",
        sha256: contentHash,
        recipientCount: list.contacts.length,
      },
    })
    .catch(() => {});

  return { success: sentCount > 0 || list.contacts.length === 0, sentCount };
}

/**
 * Builds HTML template to warn users when their usage approaches or reaches plan capacity
 */
export function buildLimitWarningEmailHtml({
  email,
  tier,
  metricName,
  used,
  limit,
  percentUsed,
  resetDate,
}: {
  email: string;
  tier: string;
  metricName: string;
  used: number | string;
  limit: number | string;
  percentUsed: number;
  resetDate?: string;
}): string {
  const isCapped = percentUsed >= 100;
  const accentColor = isCapped ? "#DC2626" : "#B45309";
  const pct = Math.min(100, Math.max(0, percentUsed));

  return renderEmailLayout({
    brandName: "DynamicQR",
    eyebrow: isCapped ? "Limit Reached" : `${pct}% Used`,
    accentColor,
    title: isCapped
      ? `You reached your ${metricName} limit`
      : `Approaching your ${metricName} limit`,
    preheader: `${used} of ${limit} ${metricName} used on your ${tier.toUpperCase()} plan`,
    bodyHtml: `
      <p style="margin:0 0 18px;color:#374151;">
        Your <strong>${escapeEmailHtml(tier.toUpperCase())}</strong> workspace has used <strong>${escapeEmailHtml(String(used))} of ${escapeEmailHtml(String(limit))} ${escapeEmailHtml(metricName)}</strong> (${pct}%).
      </p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7F8F5;border:1px solid #E4E6E0;border-radius:12px;margin:0 0 20px;">
        <tr>
          <td style="padding:16px 18px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:10px;">
              <tr>
                <td style="font-size:13px;font-weight:600;color:#11140F;">${escapeEmailHtml(metricName)}</td>
                <td align="right" style="font-size:13px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:700;color:${accentColor};">${escapeEmailHtml(String(used))} / ${escapeEmailHtml(String(limit))}</td>
              </tr>
            </table>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#E4E6E0;border-radius:999px;height:8px;overflow:hidden;">
              <tr>
                <td width="${pct}%" style="background:${accentColor};height:8px;border-radius:999px;font-size:0;line-height:0;">&nbsp;</td>
                <td width="${Math.max(0, 100 - pct)}%" style="font-size:0;line-height:0;">&nbsp;</td>
              </tr>
            </table>
            ${
              resetDate
                ? `<div style="font-size:12.5px;color:#6B7280;margin-top:10px;">Resets automatically on <strong>${escapeEmailHtml(resetDate)}</strong>.</div>`
                : ""
            }
          </td>
        </tr>
      </table>

      <p style="margin:0;color:#4B5563;font-size:14px;">
        ${
          isCapped
            ? "Existing published codes keep redirecting normally. Upgrade your plan or archive older links to publish new slots."
            : "Upgrade anytime to unlock higher monthly volume and keep campaigns scaling cleanly."
        }
      </p>
    `,
    ctaLabel: "View Upgrade Options",
    ctaUrl: `${APP_URL}/pricing`,
    footerHtml: `DynamicQR &middot; Sent to ${escapeEmailHtml(email)} &middot; <a href="${APP_URL}/pricing" style="color:#6B7280;text-decoration:underline;">Manage Plan</a>`,
  });
}

/**
 * Builds HTML template for Weekly AI Scan Digest
 */
export function buildWeeklyDigestEmailHtml({
  email,
  totalScans,
  summary,
  recommendations,
}: {
  email: string;
  totalScans: number;
  summary: string;
  recommendations: string[];
}): string {
  const recListHtml = recommendations
    .map(
      (r) =>
        `<tr><td style="padding:10px 0;border-bottom:1px solid #ECEEE9;font-size:14px;line-height:1.55;color:#374151;"><span style="color:#2F6B4F;font-weight:700;margin-right:8px;">&bull;</span>${escapeEmailHtml(r)}</td></tr>`
    )
    .join("");

  return renderEmailLayout({
    brandName: "DynamicQR",
    eyebrow: "Weekly Digest",
    title: "Your 7-day campaign snapshot",
    preheader: `${totalScans.toLocaleString()} scans recorded across your links this week`,
    bodyHtml: `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7F8F5;border:1px solid #E4E6E0;border-radius:12px;margin:0 0 22px;">
        <tr>
          <td style="padding:16px 18px;">
            <div style="font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:uppercase;letter-spacing:0.08em;color:#6B7280;font-weight:700;">7-Day Verified Scans</div>
            <div style="font-size:30px;font-weight:800;letter-spacing:-0.02em;color:#11140F;margin-top:4px;">${totalScans.toLocaleString()}</div>
          </td>
        </tr>
      </table>

      <div style="margin:0 0 22px;">
        <div style="font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:uppercase;letter-spacing:0.08em;color:#2F6B4F;font-weight:700;margin-bottom:8px;">AI Summary</div>
        <p style="margin:0;color:#374151;">${escapeEmailHtml(summary)}</p>
      </div>

      ${
        recommendations.length > 0
          ? `<div style="margin:0 0 6px;">
              <div style="font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:uppercase;letter-spacing:0.08em;color:#6B7280;font-weight:700;margin-bottom:6px;">Recommended Next Steps</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #ECEEE9;">
                ${recListHtml}
              </table>
            </div>`
          : ""
      }
    `,
    ctaLabel: "Open Workspace",
    ctaUrl: `${APP_URL}/#workspace`,
    footerHtml: `DynamicQR &middot; Weekly report sent to ${escapeEmailHtml(email)}`,
  });
}

/**
 * Builds HTML template for 1st-of-month Limit Reset Notification
 */
export function buildMonthlyResetEmailHtml({
  email,
  tier,
}: {
  email: string;
  tier: string;
}): string {
  return renderEmailLayout({
    brandName: "DynamicQR",
    eyebrow: "Monthly Reset",
    title: "Your monthly quotas refreshed",
    preheader: `Your ${tier.toUpperCase()} monthly scan and AI counters reset to zero`,
    bodyHtml: `
      <p style="margin:0 0 18px;color:#374151;">
        Your <strong>${escapeEmailHtml(tier.toUpperCase())}</strong> plan monthly usage counters have reset for the new billing cycle.
      </p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7F8F5;border:1px solid #E4E6E0;border-radius:12px;margin:0 0 18px;">
        <tr>
          <td style="padding:16px 18px;font-size:14px;color:#11140F;line-height:1.7;">
            <div><strong style="color:#2F6B4F;">&#10003;</strong> Monthly scan allowance refreshed</div>
            <div><strong style="color:#2F6B4F;">&#10003;</strong> Monthly AI compute budget renewed</div>
          </td>
        </tr>
      </table>

      <p style="margin:0;color:#6B7280;font-size:14px;">
        All published QR codes and routing rules continue resolving normally without changes.
      </p>
    `,
    ctaLabel: "Go to Workspace",
    ctaUrl: `${APP_URL}/#workspace`,
    footerHtml: `DynamicQR &middot; Sent to ${escapeEmailHtml(email)} &middot; <a href="${APP_URL}/pricing" style="color:#6B7280;text-decoration:underline;">Manage Subscription</a>`,
  });
}

/**
 * Builds HTML template for New User Welcome & Onboarding
 */
export function buildWelcomeEmailHtml({
  email,
  name,
}: {
  email: string;
  name?: string;
}): string {
  const greeting = name ? `Hi ${escapeEmailHtml(name)},` : "Hi there,";
  return renderEmailLayout({
    brandName: "DynamicQR",
    eyebrow: "Welcome",
    title: "Your workspace is ready",
    preheader: "Create permanent QR codes you can reroute anytime",
    bodyHtml: `
      <p style="margin:0 0 18px;color:#374151;">
        ${greeting} thanks for joining DynamicQR. Print a code once and update destinations, smart routes, or storefronts anytime from your workspace.
      </p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7F8F5;border:1px solid #E4E6E0;border-radius:12px;">
        <tr>
          <td style="padding:16px 18px;">
            <div style="font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:uppercase;letter-spacing:0.08em;color:#2F6B4F;font-weight:700;margin-bottom:10px;">Three Ways to Start</div>
            <div style="font-size:14px;color:#374151;line-height:1.6;margin-bottom:8px;"><strong style="color:#11140F;">1. Create a dynamic link:</strong> Pick a clean short code and set your live destination.</div>
            <div style="font-size:14px;color:#374151;line-height:1.6;margin-bottom:8px;"><strong style="color:#11140F;">2. Export for print:</strong> Download crisp PNG, SVG, or 300 DPI print sheets with safe quiet zones.</div>
            <div style="font-size:14px;color:#374151;line-height:1.6;"><strong style="color:#11140F;">3. Update anytime:</strong> Switch URLs, add OS/time rules, or launch a storefront or vCard without reprinting.</div>
          </td>
        </tr>
      </table>
    `,
    ctaLabel: "Open Workspace",
    ctaUrl: `${APP_URL}/#workspace`,
    footerHtml: `DynamicQR &middot; Sent to ${escapeEmailHtml(email)} &middot; <a href="${APP_URL}/privacy" style="color:#6B7280;text-decoration:underline;">Privacy Policy</a>`,
  });
}
