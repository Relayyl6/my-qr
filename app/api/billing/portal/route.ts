import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { APP_URL } from "@/lib/config";
import { requireWorkspacePermission } from "@/lib/rbac/workspace";

export async function POST(_req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const perm = await requireWorkspacePermission(user.id, "billing:manage");
    if (!perm.ok) {
      return NextResponse.json({ error: perm.error }, { status: perm.status });
    }

    const owner =
      perm.ctx.ownerId === user.id
        ? user
        : await prisma.user.findUnique({ where: { id: perm.ctx.ownerId } });
    const customerId = owner?.stripeCustomerId || null;

    if (!customerId || !process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY === "sk_test_placeholder_key") {
      return NextResponse.json({
        url: `${APP_URL}/pricing?notice=manage_subscription`,
      });
    }

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${APP_URL}/settings?tab=billing`,
    });

    return NextResponse.json({ url: portalSession.url });
  } catch (error) {
    console.error("[Stripe Portal Error]:", error);
    return NextResponse.json({ error: "Failed to create billing portal session." }, { status: 500 });
  }
}
