import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { broadcastNewsletterCampaign, getGmailSentTodayCount } from "@/lib/email/send";
import { getCurrentUser, isPlatformAdminEmail } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const isAdmin = Boolean(user && isPlatformAdminEmail(user.email));

    if (!user || !isAdmin) {
      return NextResponse.json({ error: "Unauthorized: Admin access required" }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const { subject, bodyHtml, campaignId } = body;

    if (!subject || !bodyHtml) {
      return NextResponse.json({ error: "Subject and bodyHtml are required" }, { status: 400 });
    }

    // Upsert or fetch campaign record
    let targetCampaignId = campaignId;
    if (!targetCampaignId) {
      const created = await prisma.newsletterCampaign.create({
        data: {
          subject,
          bodyHtml,
          status: "sending",
        },
      });
      targetCampaignId = created.id;
    }

    const result = await broadcastNewsletterCampaign({
      campaignId: targetCampaignId,
      subject,
      bodyHtml,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          error: result.error,
          provider: result.provider,
          sentCount: result.sentCount,
        },
        { status: 422 }
      );
    }

    // Persist immutable BroadcastSnapshot (Workstream G)
    const plainText = String(bodyHtml).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const sha256 = crypto
      .createHash("sha256")
      .update(`${subject}\n${bodyHtml}\n${plainText}`)
      .digest("hex");

    await prisma.broadcastSnapshot
      .upsert({
        where: { platformCampaignId: targetCampaignId },
        create: {
          campaignType: "platform",
          platformCampaignId: targetCampaignId,
          subject,
          documentJson: body.documentJson ?? { subject, blocks: [] },
          renderedHtml: bodyHtml,
          plainText,
          assetUrls: [],
          renderVersion: "email-doc-v1",
          sha256,
          recipientCount: result.sentCount || 0,
        },
        update: {},
      })
      .catch(() => {});

    return NextResponse.json({
      success: true,
      campaignId: targetCampaignId,
      sentCount: result.sentCount,
      provider: result.provider,
    });
  } catch (err: any) {
    console.error("[Broadcast Campaign Error]:", err);
    return NextResponse.json({ error: err.message || "Failed to broadcast campaign" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const isAdmin = Boolean(user && isPlatformAdminEmail(user.email));

    if (!user || !isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const sentToday = await getGmailSentTodayCount();
    const activeSubscribers = await prisma.newsletterSubscriber.count({
      where: { status: "active" },
    });
    const pendingSubscribers = await prisma.newsletterSubscriber.count({
      where: { status: "pending" },
    });

    const isResendConfigured = Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0);

    return NextResponse.json({
      activeSubscribers,
      pendingSubscribers,
      sentTodayGmail: sentToday,
      gmailDailyLimit: 450,
      remainingGmailQuota: Math.max(0, 450 - sentToday),
      isResendConfigured,
      activeProvider: isResendConfigured ? "resend" : "gmail",
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
