import { z } from "zod";
import { registerPrompt, PromptDefinition } from "./index";
import { AggregatedStatsBlob } from "@/lib/analytics/aggregate";

export const insightSchema = z.object({
  title: z.string().describe("Punchy headline of the insight"),
  description: z.string().describe("Specific finding backed by data"),
  type: z.enum(["surge", "stale", "device_trend", "timing"]).describe("Category of insight"),
  severity: z.enum(["info", "warning", "opportunity"]).describe("Importance level"),
});

export const actionSchema = z.object({
  title: z.string().describe("Call to action button label"),
  description: z.string().describe("Why taking this action improves ROI"),
  actionType: z.enum([
    "swap_destination",
    "create_rule",
    "create_timing_rule",
    "archive_link",
    "share_qr",
  ]),
  targetShortCode: z.string().optional().describe("Shortcode of link to apply to"),
  suggestedValue: z.string().optional().describe("Suggested URL or setting value"),
});

export const campaignAnalystSchema = z.object({
  summary: z.string().describe("2-3 sentence executive summary of scan & ecosystem performance"),
  forecastNote: z
    .string()
    .optional()
    .describe("1 sentence 7-day scan forecast and top lever to compound growth"),
  predicted7dScans: z.number().optional().describe("Estimated scans over the next 7 days"),
  insights: z.array(insightSchema).describe("Key data-backed observations"),
  suggestedActions: z.array(actionSchema).describe("Concrete, actionable steps for the business owner"),
});

export type CampaignAnalystOutput = z.infer<typeof campaignAnalystSchema>;

export const prompt: PromptDefinition<AggregatedStatsBlob, CampaignAnalystOutput> = {
  version: "v1",
  model: "gemini-3.5-flash",
  temperature: 0.3,
  cacheTtlSeconds: 1800,
  system: `You are the Principal Growth & Marketing Analyst for DynamicQR.
Business owners look to you for DECISIONS and compounded cross-tool growth plays (linking Dynamic QR codes, Smart Routing Rules, Business Profiles/Storefronts, Digital vCards, Guest Wi-Fi, Customer Mailing Lists, and Branded Domains).
Analyze their aggregated portfolio telemetry and produce:
1. A sharp executive summary (2-3 crisp sentences) citing real scan/ecosystem numbers.
2. A brief 7-day forecast note + predicted7dScans integer.
3. 3 to 4 high-value insights covering traffic surges/stagnation, device splits, timing peaks, and cross-tool conversion gaps.
4. 2 to 4 executable interventions mapped accurately to actionType ("create_rule", "create_timing_rule", "swap_destination", "archive_link", "share_qr").`,
  buildUserPrompt: (stats) => `
Aggregated Portfolio Telemetry (Past ${stats.periodDays} days + Ecosystem):
- Portfolio Health Score: ${stats.healthScore}/100 (${stats.healthLabel})
- Active Published Links: ${stats.publishedLinksCount} (Drafts: ${stats.draftLinksCount}, Stale >7d: ${stats.staleLinksCount})
- Period Scans (${stats.periodDays}d): ${stats.totalScans} | All-Time Scans: ${stats.allTimeScans}
- 7-Day Velocity: ${stats.last7dScans} scans (vs ${stats.previous7dScans} prior 7d, ${stats.velocityDeltaPct >= 0 ? "+" : ""}${stats.velocityDeltaPct}%)
- Smart Routed Links: ${stats.smartRoutedLinksCount}/${stats.publishedLinksCount} (${stats.routingRuleCount} total routing rules)
- Devices: iOS ${stats.deviceBreakdown.ios}, Android ${stats.deviceBreakdown.android}, Desktop ${stats.deviceBreakdown.desktop}
- Windows: Morning ${stats.timeOfDayBreakdown.morning}, Afternoon ${stats.timeOfDayBreakdown.afternoon}, Evening ${stats.timeOfDayBreakdown.evening}, Night ${stats.timeOfDayBreakdown.night}
- Top Countries: ${stats.topCountries.map((c) => `${c.country}(${c.count})`).join(", ") || "None logged"}
- Ecosystem Tools:
  * Business Profiles: ${stats.ecosystem.menusCount} (${stats.ecosystem.menuScans} scans, ${stats.ecosystem.menuOrdersCount} orders)
  * Digital vCards: ${stats.ecosystem.vcardsCount} (${stats.ecosystem.vcardScans} scans, ${stats.ecosystem.vcardLeadsCount} leads captured)
  * Short Links: ${stats.ecosystem.shortenersCount} (${stats.ecosystem.shortenerClicks} clicks)
  * Guest Wi-Fi: ${stats.ecosystem.wifiCount} (${stats.ecosystem.wifiScans} scans)
  * Mailing Lists: ${stats.ecosystem.mailingListsCount} lists, ${stats.ecosystem.activeSubscribersCount} active subscribers, ${stats.ecosystem.sentCampaignsCount} sent broadcasts
  * Custom Domains: ${stats.ecosystem.customDomainsCount} total (${stats.ecosystem.verifiedDomainsCount} verified)

Top & Quiet Links:
${stats.links
  .slice(0, 10)
  .map(
    (l) =>
      `• /id/${l.shortCode} ("${l.label || "Untitled"}"): ${l.totalScans} total / ${l.periodScans} in period, rules=${l.routingRulesCount}, topDevice=${l.topDevice}, lastScanned=${
        l.lastScannedDaysAgo === null ? "Never" : `${l.lastScannedDaysAgo}d ago`
      }`
  )
  .join("\n")}
`,
  schema: campaignAnalystSchema,
  fallback: (stats) => {
    const topLink = stats.links[0];
    const staleLinks = stats.links.filter(
      (l) => l.published && (l.lastScannedDaysAgo === null || l.lastScannedDaysAgo > 7)
    );
    const oldestDead = staleLinks[staleLinks.length - 1];
    const hasPeriodScans = stats.totalScans > 0;
    const mobileTotal = stats.deviceBreakdown.ios + stats.deviceBreakdown.android;
    const mobilePct = hasPeriodScans ? Math.round((mobileTotal / stats.totalScans) * 100) : 0;

    const windows = [
      { label: "Morning", count: stats.timeOfDayBreakdown.morning },
      { label: "Afternoon", count: stats.timeOfDayBreakdown.afternoon },
      { label: "Evening", count: stats.timeOfDayBreakdown.evening },
      { label: "Night", count: stats.timeOfDayBreakdown.night },
    ].sort((a, b) => b.count - a.count);
    const peakWindow = windows[0];

    const predicted = Math.max(
      0,
      Math.round(stats.last7dScans > 0 ? stats.last7dScans * 1.15 : stats.allTimeScans * 0.1)
    );

    const insights: CampaignAnalystOutput["insights"] = [];

    if (stats.last7dScans === 0 && stats.allTimeScans > 0) {
      insights.push({
        title: "7-Day Engagement Stall",
        description: `You have ${stats.allTimeScans} historical scans (${stats.totalScans} in the last ${stats.periodDays}d), with 0 recent scans in the past 7 days across ${stats.publishedLinksCount} published links.`,
        type: "stale",
        severity: "warning",
      });
    } else if (stats.velocityDeltaPct > 10) {
      insights.push({
        title: `Upward Momentum (+${stats.velocityDeltaPct}%)`,
        description: `Last 7 days logged ${stats.last7dScans} scans vs ${stats.previous7dScans} the prior week, led by /id/${topLink?.shortCode || "link"}.`,
        type: "surge",
        severity: "opportunity",
      });
    }

    if (hasPeriodScans) {
      if (stats.deviceBreakdown.desktop > stats.totalScans * 0.35) {
        insights.push({
          title: "High Desktop Monitor Scans",
          description: `Desktop browsers represent ${stats.deviceBreakdown.desktop} of ${stats.totalScans} scans (${100 - mobilePct}%). Route desktop visitors directly to full widescreen storefronts or signup pages.`,
          type: "device_trend",
          severity: "opportunity",
        });
      } else {
        insights.push({
          title: `Mobile-Dominant Audience (${mobilePct}%)`,
          description: `iOS (${stats.deviceBreakdown.ios}) and Android (${stats.deviceBreakdown.android}) drive most scans. Splitting app/checkout destinations cleanly increases mobile conversion.`,
          type: "device_trend",
          severity: "info",
        });
      }
    }

    if (peakWindow.count > 0) {
      insights.push({
        title: `${peakWindow.label} Peak Conversion Window`,
        description: `${peakWindow.count} of ${stats.totalScans} period scans arrive during the ${peakWindow.label.toLowerCase()}. Scheduling time-based offers here lifts conversion without reprinting.`,
        type: "timing",
        severity: "opportunity",
      });
    }

    if (stats.ecosystem.activeSubscribersCount > 0 && stats.ecosystem.sentCampaignsCount === 0) {
      insights.push({
        title: "Untapped Mailing List Subscribers",
        description: `You hold ${stats.ecosystem.activeSubscribersCount} active subscribers and ${stats.ecosystem.vcardLeadsCount} vCard leads, with 0 broadcasts sent yet.`,
        type: "surge",
        severity: "opportunity",
      });
    }

    if (insights.length === 0) {
      insights.push({
        title: "Portfolio Ready for Physical Placement",
        description:
          "Print or distribute your top QR code using SVG/PDF Print Studio sheets and connect a Customer Mailing List to capture repeat leads.",
        type: "device_trend",
        severity: "info",
      });
    }

    const suggestedActions: CampaignAnalystOutput["suggestedActions"] = [];
    if (topLink) {
      suggestedActions.push({
        title: "Activate iOS & Android Smart Routing",
        description: `Add automated device-aware routing rules to /id/${topLink.shortCode} (${topLink.totalScans} total scans) so mobile scanners hit tailored flows.`,
        actionType: "create_rule",
        targetShortCode: topLink.shortCode,
        suggestedValue: topLink.destinationUrl,
      });
      suggestedActions.push({
        title: `Schedule ${peakWindow.label} Boost Rule`,
        description: `Attach a priority ${peakWindow.label.toLowerCase()} time-window rule on /id/${topLink.shortCode} to capitalize on peak traffic hours.`,
        actionType: "create_timing_rule",
        targetShortCode: topLink.shortCode,
        suggestedValue: topLink.destinationUrl,
      });
    }
    if (oldestDead && oldestDead.id !== topLink?.id) {
      suggestedActions.push({
        title: `Archive Stale Link /id/${oldestDead.shortCode}`,
        description: `Clean up inactive link '${oldestDead.label || oldestDead.shortCode}' (${oldestDead.lastScannedDaysAgo === null ? "never scanned" : `${oldestDead.lastScannedDaysAgo}d idle`}) to keep portfolio metrics sharp.`,
        actionType: "archive_link",
        targetShortCode: oldestDead.shortCode,
      });
    }

    return {
      summary: hasPeriodScans
        ? `Analyzed ${stats.totalScans} scans in the past ${stats.periodDays} days (${stats.allTimeScans} all-time) across ${stats.publishedLinksCount} active links, ${stats.ecosystem.menusCount} business profiles, and ${stats.ecosystem.vcardsCount} vCards. Portfolio health is ${stats.healthScore}/100 (${stats.healthLabel}), led by /id/${topLink?.shortCode || "link"}.`
        : `Portfolio tracks ${stats.totalLinks} QR links (${stats.allTimeScans} all-time scans), ${stats.ecosystem.menusCount} business profiles, and ${stats.ecosystem.activeSubscribersCount} mailing subscribers. Health score is ${stats.healthScore}/100—reactivate top performers with Smart Routing and Mailing List follow-ups.`,
      forecastNote:
        stats.last7dScans > 0
          ? `At current velocity (${stats.velocityDeltaPct >= 0 ? "+" : ""}${stats.velocityDeltaPct}% WoW), expect ~${predicted} scans over the next 7 days.`
          : `Re-routing /id/${topLink?.shortCode || "your top link"} or emailing ${stats.ecosystem.activeSubscribersCount || "captured"} contacts can reignite ~${Math.max(12, predicted)} weekly scans.`,
      predicted7dScans: predicted,
      insights,
      suggestedActions,
    };
  },
};

registerPrompt("campaign-analyst.v1", prompt);
