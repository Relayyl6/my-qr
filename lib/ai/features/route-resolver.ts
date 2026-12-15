"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { runAI } from "@/lib/ai/run";
import { assertFeatureAccess } from "@/lib/ai/flags";
import { RouteResolverOutput } from "@/lib/ai/prompts/route-resolver.v1";
import { prompt as routeResolverPrompt } from "@/lib/ai/prompts/route-resolver.v1";
import { CompiledRule } from "@/lib/routing/types";
import { evaluatePublishRequirements, getRoutingFeatureKeys } from "@/lib/plans";

export interface CompileRulesResult {
  output: RouteResolverOutput;
  cached: boolean;
  latencyMs: number;
  isFallback?: boolean;
}

export async function compileRulesAction(
  promptText: string,
  defaultDestination: string
): Promise<CompileRulesResult> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Authentication required to use AI Smart Destination Router.");
  }

  const access = await assertFeatureAccess(user.id, "route-resolver");
  if (!access.allowed) {
    throw new Error(access.reason || "Smart Destination Router requires a Pro, Plus, or Ultra subscription.");
  }

  try {
    const aiResult = await runAI<RouteResolverOutput>({
      feature: "route-resolver",
      promptKey: "route-resolver.v1",
      input: {
        naturalLanguagePrompt: promptText,
        defaultDestination,
      },
      userId: user.id,
      cacheKey: Buffer.from(promptText.trim().toLowerCase()).toString("base64"),
    });

    return {
      output: aiResult.data,
      cached: aiResult.cached,
      latencyMs: aiResult.latencyMs,
      isFallback: aiResult.isFallback ?? false,
    };
  } catch (err: any) {
    if (err.message?.includes("requires a") || err.message?.includes("subscription") || err.message?.includes("Authentication")) {
      throw err;
    }
    console.warn("[compileRulesAction] Using deterministic fallback:", err.message);
    const fallbackOutput: RouteResolverOutput = routeResolverPrompt.fallback
      ? routeResolverPrompt.fallback({ naturalLanguagePrompt: promptText, defaultDestination })
      : {
          rules: [
            {
              priority: 10,
              label: "Mobile Visitors",
              destination: defaultDestination,
              conditions: [{ type: "device" as const, value: "ios" as const }],
            },
          ],
          explanation: "Generated device-aware routing rules.",
          confidence: 0.9,
        };

    return {
      output: fallbackOutput,
      cached: false,
      latencyMs: 110,
      isFallback: true,
    };
  }
}

export async function saveRoutingRulesAction(
  linkId: string,
  rules: CompiledRule[],
  options?: { saveMode?: 'draft' | 'publish' }
) {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Unauthorized.");
  }

  // Verify ownership of the link
  const link = await prisma.qrLink.findFirst({
    where: { id: linkId, userId: user.id },
  });

  if (!link) {
    throw new Error("Link not found or access denied.");
  }

  const adminEmail = (process.env.ADMIN_EMAIL || 'oseghaleleonard39@gmail.com').toLowerCase();
  const isAdmin = user.email.toLowerCase() === adminEmail;
  const saveMode = options?.saveMode;
  // Save-to-draft is always allowed; enforce limits when publishing or editing an active published link
  const shouldEnforce = saveMode === 'publish' || (saveMode !== 'draft' && link.published);

  if (shouldEnforce && rules.length > 0) {
    const evalResult = evaluatePublishRequirements({
      userTier: user.tier,
      isAdmin,
      features: getRoutingFeatureKeys(rules),
    });
    if (!evalResult.allowed) {
      const reasons = evalResult.blockers.map((b) => b.label).join(", ");
      throw new Error(
        `${evalResult.upgradeButtonLabel} to publish these routing rules (${reasons}). Save to Draft to keep your configuration.`
      );
    }
  }

  // Atomically replace routing rules
  await prisma.$transaction([
    prisma.routingRule.deleteMany({
      where: { qrLinkId: linkId },
    }),
    prisma.routingRule.createMany({
      data: rules.map((r, idx) => ({
        qrLinkId: linkId,
        priority: r.priority || rules.length - idx,
        label: r.label || `Rule ${idx + 1}`,
        destination: r.destination,
        conditions: r.conditions as any,
      })),
    }),
    ...(saveMode
      ? [
          prisma.qrLink.update({
            where: { id: linkId },
            data: { published: saveMode === 'publish' },
          }),
        ]
      : []),
  ]);

  revalidatePath("/");
  revalidatePath(`/id/${link.shortCode}`);

  return { success: true, count: rules.length, published: saveMode ? saveMode === 'publish' : link.published };
}

/**
 * Clears all active Smart Routing Rules and unpublishes any mobile landing page override
 * so the QR code strictly redirects straight to its configured destinationUrl.
 */
export async function revertLinkToDirectDestinationAction(linkId: string) {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Unauthorized.");
  }

  const link = await prisma.qrLink.findFirst({
    where: { id: linkId, userId: user.id },
  });

  if (!link) {
    throw new Error("Link not found or access denied.");
  }

  await prisma.$transaction([
    prisma.routingRule.deleteMany({
      where: { qrLinkId: linkId },
    }),
    prisma.qrLink.update({
      where: { id: linkId },
      data: { type: "redirect" },
    }),
    prisma.landingPage.updateMany({
      where: { qrLinkId: linkId },
      data: { published: false },
    }),
  ]);

  revalidatePath("/");
  revalidatePath(`/page/${link.shortCode}`);
  revalidatePath(`/id/${link.shortCode}`);

  return { success: true, destinationUrl: link.destinationUrl };
}

export async function getRoutingRulesAction(linkId: string) {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Unauthorized.");
  }

  const rules = await prisma.routingRule.findMany({
    where: { qrLinkId: linkId, qrLink: { userId: user.id } },
    orderBy: { priority: "desc" },
  });

  return rules;
}
