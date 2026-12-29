import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendEmail, buildMonthlyResetEmailHtml } from "@/lib/email/send";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const authHeader = request.headers.get("authorization") || "";
  const expected = `Bearer ${cronSecret}`;
  const ok =
    authHeader.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(authHeader), Buffer.from(expected));
  if (!ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    // Use Date.UTC(..., month + 1, 1) so Jan 31 never overflows Feb -> March 1
    const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0));

    // Reset usedThisMonth to 0 for all active user AI credits
    const resetResult = await prisma.aiCredit.updateMany({
      data: {
        usedThisMonth: 0,
        resetAt: nextMonth,
      },
    });

    console.info(`[Monthly AI Credit Reset] Reset ${resetResult.count} user credits.`);

    // Notify active users that their monthly scan and AI limits have reset
    const activeUsers = await prisma.user.findMany({
      where: {
        isDeactivated: false,
        links: {
          some: { isArchived: false },
        },
      },
      select: { id: true, email: true, tier: true },
    });

    for (const u of activeUsers) {
      if (u.email) {
        await sendEmail({
          to: u.email,
          subject: "Your DynamicQR monthly quotas have reset",
          html: buildMonthlyResetEmailHtml({
            email: u.email,
            tier: u.tier || "free",
          }),
        }).catch((err) => console.error(`[Monthly Reset Email Error for ${u.email}]:`, err));
      }
    }

    return NextResponse.json({
      success: true,
      creditsReset: resetResult.count,
      notifiedUsers: activeUsers.length,
      nextReset: nextMonth.toISOString(),
    });
  } catch (error: any) {
    console.error("[Monthly Credit Reset Failed]:", error);

    return NextResponse.json({ error: "Monthly credit reset failed." }, { status: 500 });
  }
}
