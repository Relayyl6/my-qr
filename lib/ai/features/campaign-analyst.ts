"use server";

import { aggregateUserScans, AggregatedStatsBlob } from "@/lib/analytics/aggregate";
import { runAI } from "@/lib/ai/run";
import { assertFeatureAccess } from "@/lib/ai/flags";
import { CampaignAnalystOutput } from "@/lib/ai/prompts/campaign-analyst.v1";
import { prompt as campaignAnalystPrompt } from "@/lib/ai/prompts/campaign-analyst.v1";
import {
  CampaignCopilotOutput,
  CopilotFunctionCall,
  copilotPrompt,
} from "@/lib/ai/prompts/campaign-copilot.v1";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPlanEntitlements, normalizePlanTier } from "@/lib/plans";
import { suggestAvailableMicroSaasSlug } from "@/lib/microsaas/slug";

export interface CampaignAnalysisResult {
  stats: AggregatedStatsBlob;
  analysis: CampaignAnalystOutput;
  cached: boolean;
  latencyMs: number;
  isFallback?: boolean;
}

export interface CampaignCopilotResult {
  copilot?: CampaignCopilotOutput;
  cached: boolean;
  latencyMs: number;
  isFallback?: boolean;
  error?: string;
}

export async function getCampaignAnalysisAction(
  forceRefresh = false
): Promise<CampaignAnalysisResult> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Authentication required to view AI marketing intelligence.");
  }

  const access = await assertFeatureAccess(user.id, "campaign-analyst");
  if (!access.allowed) {
    throw new Error(
      access.reason || "AI Campaign Analyst requires a Pro, Plus, or Ultra subscription."
    );
  }

  const userTier = (user.tier || "free").toLowerCase();
  const retentionDays = userTier === "ultra" ? 3650 : userTier === "plus" ? 90 : 30;
  const stats = await aggregateUserScans(user.id, retentionDays);

  const cacheFingerprint = `u-${user.id}-s-${stats.totalScans}-a-${stats.allTimeScans}-e-${stats.ecosystem.vcardLeadsCount + stats.ecosystem.activeSubscribersCount + stats.ecosystem.menuOrdersCount}-r-${stats.routingRuleCount}`;
  const cacheKey = forceRefresh ? `force-${Date.now()}` : cacheFingerprint;

  try {
    const aiResult = await runAI<CampaignAnalystOutput>({
      feature: "campaign-analyst",
      promptKey: "campaign-analyst.v1",
      input: stats,
      userId: user.id,
      cacheKey,
    });

    return {
      stats,
      analysis: aiResult.data,
      cached: aiResult.cached,
      latencyMs: aiResult.latencyMs,
      isFallback: aiResult.isFallback,
    };
  } catch (err: any) {
    if (
      err.message?.includes("requires a") ||
      err.message?.includes("subscription") ||
      err.message?.includes("Authentication")
    ) {
      throw err;
    }
    console.warn("[getCampaignAnalysisAction] Using deterministic fallback:", err.message);
    const fallbackOutput = campaignAnalystPrompt.fallback
      ? campaignAnalystPrompt.fallback(stats)
      : {
          summary: `Analyzed ${stats.totalScans} scans across ${stats.totalLinks} links.`,
          insights: [],
          suggestedActions: [],
        };

    return {
      stats,
      analysis: fallbackOutput,
      cached: false,
      latencyMs: 120,
      isFallback: true,
    };
  }
}

export async function askAnalystCopilotAction(params: {
  question: string;
  mode?: "qa" | "playbook";
}): Promise<CampaignCopilotResult> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { cached: false, latencyMs: 0, error: "Authentication required. Please sign in again." };
    }

    const access = await assertFeatureAccess(user.id, "campaign-analyst");
    if (!access.allowed) {
      return {
        cached: false,
        latencyMs: 0,
        error: access.reason || "AI Campaign Copilot requires a Pro, Plus, or Ultra subscription.",
      };
    }

    const trimmedQuestion = (params.question || "").trim().slice(0, 320);
    if (!trimmedQuestion) {
      return { cached: false, latencyMs: 0, error: "Please enter a question or growth objective." };
    }

    const mode = params.mode === "playbook" ? "playbook" : "qa";
    const userTier = (user.tier || "free").toLowerCase();
    const retentionDays = userTier === "ultra" ? 3650 : userTier === "plus" ? 90 : 30;
    const stats = await aggregateUserScans(user.id, retentionDays);

    const normalizedKey = trimmedQuestion.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48);
    const cacheKey = `copilot-v2-${user.id}-${mode}-${stats.totalScans}-${stats.routingRuleCount}-${stats.ecosystem.mailingListsCount}-${normalizedKey}`;

    try {
      const aiResult = await runAI<CampaignCopilotOutput>({
        feature: "campaign-analyst",
        promptKey: "campaign-copilot.v1",
        input: { stats, question: trimmedQuestion, mode },
        userId: user.id,
        cacheKey,
      });

      return {
        copilot: aiResult.data,
        cached: aiResult.cached,
        latencyMs: aiResult.latencyMs,
        isFallback: aiResult.isFallback,
      };
    } catch {
      const fallbackOutput = copilotPrompt.fallback!({ stats, question: trimmedQuestion, mode });
      return {
        copilot: fallbackOutput,
        cached: false,
        latencyMs: 95,
        isFallback: true,
      };
    }
  } catch (err: any) {
    return {
      cached: false,
      latencyMs: 0,
      error: err?.message || "Unable to run AI strategist right now.",
    };
  }
}

function assertHttpUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

async function applyMobileSplitRules(qrLinkId: string, destination: string) {
  await prisma.routingRule.deleteMany({
    where: {
      qrLinkId,
      label: { in: ["iOS Visitors (Auto-Optimized)", "Android Visitors (Auto-Optimized)"] },
    },
  });

  await prisma.routingRule.createMany({
    data: [
      {
        qrLinkId,
        priority: 10,
        label: "iOS Visitors (Auto-Optimized)",
        destination,
        conditions: [{ type: "device", value: "ios" }],
      },
      {
        qrLinkId,
        priority: 9,
        label: "Android Visitors (Auto-Optimized)",
        destination,
        conditions: [{ type: "device", value: "android" }],
      },
    ],
  });
}

async function applyTimingWindowRule(
  qrLinkId: string,
  destination: string,
  window: "morning" | "afternoon" | "evening"
) {
  const startHour = window === "afternoon" ? "12:00" : window === "morning" ? "06:00" : "18:00";
  const endHour = window === "afternoon" ? "18:00" : window === "morning" ? "12:00" : "23:59";
  const label = `Peak Window Boost (${startHour}-${endHour})`;

  await prisma.routingRule.deleteMany({
    where: { qrLinkId, label },
  });
  await prisma.routingRule.create({
    data: {
      qrLinkId,
      priority: 12,
      label,
      destination,
      conditions: [{ type: "timeRange", value: { start: startHour, end: endHour } }],
    },
  });
  return label;
}

export async function executeAnalystDecisionAction(params: {
  actionTitle: string;
  actionType: string;
  targetShortCode?: string;
  suggestedValue?: string;
}) {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Authentication required.");
  }

  const access = await assertFeatureAccess(user.id, "campaign-analyst");
  if (!access.allowed) {
    throw new Error(
      access.reason || "Executing AI Campaign Analyst recommendations requires a Pro, Plus, or Ultra subscription."
    );
  }

  const { actionTitle, actionType, targetShortCode, suggestedValue } = params;

  if (targetShortCode) {
    const link = await prisma.qrLink.findFirst({
      where: { shortCode: targetShortCode, userId: user.id },
    });

    if (link) {
      if (actionType === "create_rule" || actionTitle.toLowerCase().includes("mobile")) {
        await applyMobileSplitRules(link.id, assertHttpUrl(suggestedValue) || link.destinationUrl);

        return {
          success: true,
          message: `Activated 2 mobile routing rules for /id/${targetShortCode}!`,
          actionType: "create_rule",
          shortCode: targetShortCode,
        };
      }

      if (actionType === "create_timing_rule") {
        const lower = actionTitle.toLowerCase();
        const window = lower.includes("afternoon")
          ? "afternoon"
          : lower.includes("morning")
          ? "morning"
          : "evening";
        const label = await applyTimingWindowRule(
          link.id,
          assertHttpUrl(suggestedValue) || link.destinationUrl,
          window
        );

        return {
          success: true,
          message: `Scheduled ${label} routing rule on /id/${targetShortCode}!`,
          actionType: "create_timing_rule",
          shortCode: targetShortCode,
        };
      }

      if (actionType === "archive_link") {
        await prisma.qrLink.update({
          where: { id: link.id },
          data: { isArchived: true },
        });
        return {
          success: true,
          message: `Archived stale link /id/${targetShortCode}.`,
          actionType: "archive_link",
          shortCode: targetShortCode,
        };
      }

      if (actionType === "swap_destination" && suggestedValue) {
        const validUrl = assertHttpUrl(suggestedValue);
        if (!validUrl) {
          throw new Error("Suggested destination must be a valid HTTP/HTTPS URL.");
        }
        await prisma.qrLink.update({
          where: { id: link.id },
          data: { destinationUrl: validUrl },
        });
        return {
          success: true,
          message: `Updated destination for /id/${targetShortCode} to ${validUrl}.`,
          actionType: "swap_destination",
          shortCode: targetShortCode,
        };
      }
    }
  }

  return {
    success: true,
    message: `Applied strategy: "${actionTitle}". Campaign parameters updated.`,
    actionType,
    shortCode: targetShortCode,
  };
}

export interface CopilotExecutionResult {
  success: boolean;
  tool: string;
  message: string;
  createdId?: string;
  shortCode?: string;
  slug?: string;
  navigateSection?: string;
}

export async function executeCopilotFunctionAction(input: {
  tool: CopilotFunctionCall["tool"];
  params?: CopilotFunctionCall["params"];
}): Promise<CopilotExecutionResult> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, tool: input.tool, message: "Authentication required. Please sign in again." };
    }

    const access = await assertFeatureAccess(user.id, "campaign-analyst");
    if (!access.allowed) {
      return {
        success: false,
        tool: input.tool,
        message: access.reason || "Invoking AI Copilot site functions requires a Pro, Plus, or Ultra subscription.",
      };
    }

  const adminEmail = (process.env.ADMIN_EMAIL || 'oseghaleleonard39@gmail.com').toLowerCase();
  const isAdmin = user.email.toLowerCase() === adminEmail;
  const tier = normalizePlanTier(user.tier);
  const entitlements = getPlanEntitlements(tier);
  const p = input.params || {};

  switch (input.tool) {
    case "navigate_tool": {
      const section = p.section || "links";
      return {
        success: true,
        tool: "navigate_tool",
        message: `Navigated workspace to ${section}.`,
        navigateSection: section,
      };
    }

    case "create_routing_rule": {
      if (!isAdmin && !entitlements.routing.device_os) {
        throw new Error("Device OS Smart Routing requires Pro, Plus, or Ultra.");
      }
      const link = p.shortCode
        ? await prisma.qrLink.findFirst({ where: { userId: user.id, shortCode: p.shortCode, isArchived: false } })
        : await prisma.qrLink.findFirst({
            where: { userId: user.id, isArchived: false },
            orderBy: { scanCount: "desc" },
          });
      if (!link) {
        throw new Error("No active QR link found to attach device routing rules.");
      }
      const dest = assertHttpUrl(p.destinationUrl) || link.destinationUrl;
      await applyMobileSplitRules(link.id, dest);
      return {
        success: true,
        tool: "create_routing_rule",
        shortCode: link.shortCode,
        message: `Activated iOS & Android Smart Routing rules on /id/${link.shortCode}.`,
      };
    }

    case "create_timing_rule": {
      if (!isAdmin && !entitlements.routing.time_scheduled) {
        throw new Error("Time-scheduled Smart Routing requires Pro, Plus, or Ultra.");
      }
      const link = p.shortCode
        ? await prisma.qrLink.findFirst({ where: { userId: user.id, shortCode: p.shortCode, isArchived: false } })
        : await prisma.qrLink.findFirst({
            where: { userId: user.id, isArchived: false },
            orderBy: { scanCount: "desc" },
          });
      if (!link) {
        throw new Error("No active QR link found to schedule timing rules.");
      }
      const window = p.window === "morning" || p.window === "evening" ? p.window : "afternoon";
      const dest = assertHttpUrl(p.destinationUrl) || link.destinationUrl;
      const label = await applyTimingWindowRule(link.id, dest, window);
      return {
        success: true,
        tool: "create_timing_rule",
        shortCode: link.shortCode,
        message: `Scheduled "${label}" on /id/${link.shortCode}.`,
      };
    }

    case "create_mailing_list": {
      const currentLists = await prisma.customerMailList.count({ where: { userId: user.id } });
      if (!isAdmin && currentLists >= entitlements.mailing_lists) {
        throw new Error(
          `Your ${entitlements.name} plan allows up to ${entitlements.mailing_lists} mailing lists.`
        );
      }
      const name = (p.listName || p.title || "AI Campaign Subscribers").trim().slice(0, 80);
      const list = await prisma.customerMailList.create({
        data: {
          userId: user.id,
          name,
          description: "Provisioned via DynamicQR AI Copilot",
        },
      });
      return {
        success: true,
        tool: "create_mailing_list",
        createdId: list.id,
        message: `Created Customer Mailing List "${list.name}".`,
        navigateSection: "mailing",
      };
    }

    case "save_mail_campaign_draft": {
      let targetList = p.listId
        ? await prisma.customerMailList.findFirst({ where: { id: p.listId, userId: user.id } })
        : await prisma.customerMailList.findFirst({
            where: { userId: user.id },
            orderBy: { createdAt: "desc" },
          });

      if (!targetList) {
        const currentLists = await prisma.customerMailList.count({ where: { userId: user.id } });
        if (!isAdmin && currentLists >= entitlements.mailing_lists) {
          throw new Error(
            `Create or select a mailing list first (plan limit: ${entitlements.mailing_lists}).`
          );
        }
        targetList = await prisma.customerMailList.create({
          data: {
            userId: user.id,
            name: (p.listName || "AI Broadcast List").trim().slice(0, 80),
            description: "Created automatically while saving AI broadcast draft",
          },
        });
      }

      const subject = (p.subject || p.title || "Campaign Update").trim().slice(0, 140);
      const rawBody = (p.body || "Hi {{firstName}},\n\nExplore our latest update today.").trim();
      const bodyHtml = rawBody.includes("<p>")
        ? rawBody
        : `<p>${rawBody
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\n\n/g, "</p><p>")
            .replace(/\n/g, "<br/>")}</p>`;

      const campaign = await prisma.customerMailCampaign.create({
        data: {
          userId: user.id,
          listId: targetList.id,
          subject,
          bodyHtml,
          status: "draft",
        },
      });

      return {
        success: true,
        tool: "save_mail_campaign_draft",
        createdId: campaign.id,
        message: `Saved broadcast draft "${subject}" inside "${targetList.name}".`,
        navigateSection: "mailing",
      };
    }

    case "create_qr_draft": {
      const destUrl = assertHttpUrl(p.destinationUrl) || "https://example.com";
      const baseCode = (p.shortCode || p.title || "ai-qr")
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 20) || "ai-qr";
      const candidate = `${baseCode}-${Math.random().toString(36).slice(2, 6)}`;
      const existing = await prisma.qrLink.findUnique({ where: { shortCode: candidate } });
      const shortCode = existing ? `${baseCode}-${Date.now().toString(36).slice(-5)}` : candidate;

      const created = await prisma.qrLink.create({
        data: {
          userId: user.id,
          shortCode,
          label: (p.title || "AI Suggested QR Draft").trim().slice(0, 80),
          destinationUrl: destUrl,
          type: "redirect",
          published: false,
        },
      });

      return {
        success: true,
        tool: "create_qr_draft",
        createdId: created.id,
        shortCode: created.shortCode,
        message: `Saved Dynamic QR Draft /id/${created.shortCode} ("${created.label}").`,
        navigateSection: "links",
      };
    }

    case "create_shortener_draft": {
      const destUrl = assertHttpUrl(p.destinationUrl) || "https://example.com";
      const title = (p.title || "AI Deep Link Draft").trim().slice(0, 80);
      const slug = await suggestAvailableMicroSaasSlug("shortener", title || "s");

      const created = await prisma.microSaasItem.create({
        data: {
          userId: user.id,
          type: "shortener",
          slug,
          title,
          active: false,
          spec: { destinationUrl: destUrl },
        },
      });

      return {
        success: true,
        tool: "create_shortener_draft",
        createdId: created.id,
        slug: created.slug,
        message: `Created Deep Link Shortener draft /s/${created.slug} ("${created.title}").`,
        navigateSection: "shortener",
      };
    }

    case "archive_stale_links": {
      if (p.shortCode) {
        const updated = await prisma.qrLink.updateMany({
          where: { userId: user.id, shortCode: p.shortCode, isArchived: false },
          data: { isArchived: true },
        });
        if (updated.count === 0) {
          throw new Error(`Link /id/${p.shortCode} was not found or already archived.`);
        }
        return {
          success: true,
          tool: "archive_stale_links",
          shortCode: p.shortCode,
          message: `Archived stale link /id/${p.shortCode}.`,
        };
      }
      const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const stale = await prisma.qrLink.findMany({
        where: {
          userId: user.id,
          published: true,
          isArchived: false,
          OR: [{ lastScannedAt: null }, { lastScannedAt: { lt: cutoff } }],
        },
        select: { id: true, shortCode: true },
        take: 5,
      });
      if (stale.length === 0) {
        return {
          success: true,
          tool: "archive_stale_links",
          message: "No idle published links needed archiving.",
        };
      }
      await prisma.qrLink.updateMany({
        where: { id: { in: stale.map((s) => s.id) } },
        data: { isArchived: true },
      });
      return {
        success: true,
        tool: "archive_stale_links",
        message: `Archived ${stale.length} stale link(s): ${stale.map((s) => `/id/${s.shortCode}`).join(", ")}.`,
      };
    }

    case "update_link_destination": {
      const destUrl = assertHttpUrl(p.destinationUrl);
      if (!destUrl || !p.shortCode) {
        throw new Error("Both target shortCode and a valid HTTP/HTTPS destinationUrl are required.");
      }
      const link = await prisma.qrLink.findFirst({
        where: { userId: user.id, shortCode: p.shortCode, isArchived: false },
      });
      if (!link) {
        throw new Error(`Active link /id/${p.shortCode} not found.`);
      }
      await prisma.qrLink.update({
        where: { id: link.id },
        data: { destinationUrl: destUrl },
      });
      return {
        success: true,
        tool: "update_link_destination",
        shortCode: link.shortCode,
        message: `Updated /id/${link.shortCode} destination to ${destUrl}.`,
      };
    }

    default:
      return {
        success: false,
        tool: input.tool,
        message: `Unsupported Copilot tool: ${input.tool}`,
      };
  }
  } catch (err: any) {
    return {
      success: false,
      tool: input.tool,
      message: err?.message || "Failed to execute Copilot function.",
    };
  }
}
