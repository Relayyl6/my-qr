import { z } from "zod";
import { registerPrompt, PromptDefinition } from "./index";
import { AggregatedStatsBlob } from "@/lib/analytics/aggregate";

export interface CopilotPromptInput {
  stats: AggregatedStatsBlob;
  question: string;
  mode: "qa" | "playbook";
}

export const copilotFunctionToolSchema = z.enum([
  "create_routing_rule",
  "create_timing_rule",
  "save_mail_campaign_draft",
  "create_mailing_list",
  "create_qr_draft",
  "create_shortener_draft",
  "archive_stale_links",
  "update_link_destination",
  "navigate_tool",
]);

export const copilotBlockSchema = z.object({
  kind: z.enum(["metric_strip", "comparison_table", "timeline", "callout"]),
  title: z.string(),
  metrics: z
    .array(
      z.object({
        label: z.string(),
        value: z.string(),
        hint: z.string().optional(),
      })
    )
    .optional(),
  columns: z.array(z.string()).optional(),
  rows: z.array(z.array(z.string())).optional(),
  steps: z
    .array(
      z.object({
        phase: z.string(),
        title: z.string(),
        detail: z.string(),
      })
    )
    .optional(),
  note: z.string().optional(),
});

export const copilotFunctionCallSchema = z.object({
  id: z.string(),
  tool: copilotFunctionToolSchema,
  label: z.string(),
  description: z.string(),
  params: z
    .object({
      shortCode: z.string().optional(),
      destinationUrl: z.string().optional(),
      listId: z.string().optional(),
      listName: z.string().optional(),
      subject: z.string().optional(),
      body: z.string().optional(),
      window: z.enum(["morning", "afternoon", "evening"]).optional(),
      title: z.string().optional(),
      section: z
        .enum(["links", "menu", "vcard", "shortener", "wifi", "mailing", "domains", "analyst"])
        .optional(),
    })
    .optional(),
});

export const copilotResponseSchema = z.object({
  headline: z.string().describe("Direct answer or playbook headline"),
  answer: z.string().describe("Concise data-backed strategic narrative grounded strictly in real telemetry"),
  presentationStyle: z
    .enum(["diagnostic", "table_audit", "timeline_playbook", "action_console", "broadcast_studio"])
    .describe("Adaptive layout matching the user's question type"),
  blocks: z
    .array(copilotBlockSchema)
    .max(3)
    .describe("2-3 varied visual blocks tailored to the query (avoid repeating identical card stacks)"),
  functionCalls: z
    .array(copilotFunctionCallSchema)
    .max(4)
    .describe("Concrete site functions the user can execute immediately against their database"),
  emailCampaignDraft: z
    .object({
      subject: z.string(),
      previewText: z.string(),
      body: z.string(),
      listId: z.string().optional(),
      listName: z.string().optional(),
    })
    .optional()
    .describe("Include ONLY when the user explicitly requests email, newsletter, or broadcast copy"),
});

export type CopilotFunctionCall = z.infer<typeof copilotFunctionCallSchema>;
export type CopilotBlock = z.infer<typeof copilotBlockSchema>;
export type CampaignCopilotOutput = z.infer<typeof copilotResponseSchema>;

export const copilotPrompt: PromptDefinition<CopilotPromptInput, CampaignCopilotOutput> = {
  version: "v1",
  model: "gemini-3.5-flash",
  temperature: 0.4,
  cacheTtlSeconds: 300,
  system: `You are DynamicQR's Adaptive Intelligence Engine & Function Copilot.
You NEVER respond with cookie-cutter boilerplate or identical stacked boxes. Choose the sharpest visual structure (presentationStyle + blocks) AND real executable functionCalls matching what the user asked:

1. Adaptive Visual Blocks (blocks, pick 1-3 suited to the intent):
   - metric_strip: Compact 2-4 KPI highlight bar (e.g. comparing subscribers vs sent campaigns, or mobile % vs routing coverage).
   - comparison_table: Real markdown/grid table (columns + rows) auditing specific Mailing Lists, QR Links, or Micro-Tools using exact names, IDs/shortcodes, and numbers from telemetry.
   - timeline: Sequenced rollout stages (phase, title, detail) when the user asks for a campaign playbook, funnel sequence, or relaunch roadmap.
   - callout: Focused diagnostic insight, warning, or opportunity callout (note).

2. Real Site Function Invocations (functionCalls):
   Propose 1-4 concrete platform tool calls using ONLY exact shortCodes / listIds present in telemetry (or clean defaults when creating new assets):
   - create_routing_rule: { shortCode, destinationUrl? } — Activates iOS/Android mobile routing rules on that QR link.
   - create_timing_rule: { shortCode, window: 'morning'|'afternoon'|'evening', destinationUrl? } — Schedules peak-window Smart Routing.
   - save_mail_campaign_draft: { listId?, listName?, subject, body } — Saves an actual editable campaign draft inside PostgreSQL Customer Mailing Lists.
   - create_mailing_list: { listName } — Creates a new Customer Mailing List.
   - create_qr_draft: { title, shortCode?, destinationUrl } — Creates a safe unpublished Dynamic QR draft ready in the workspace.
   - create_shortener_draft: { title, destinationUrl } — Creates an unpublished Deep Link Shortener draft.
   - archive_stale_links: { shortCode? } — Archives idle stale QR links.
   - update_link_destination: { shortCode, destinationUrl } — Updates a QR link destination URL.
   - navigate_tool: { section } — Jumps directly to links|menu|vcard|shortener|wifi|mailing|domains.

3. Rules on emailCampaignDraft:
   - ONLY populate emailCampaignDraft when the user explicitly asks for an email, broadcast, newsletter, or subscriber message. If they ask about mailing list analytics, routing, QR codes, or general audits, OMIT emailCampaignDraft completely!`,
  buildUserPrompt: ({ stats, question, mode }) => `
Mode: ${mode === "playbook" ? "Playbook & Action Orchestration" : "Interactive Intelligence Query"}
User Request: "${question}"

Live Account Telemetry:
- Portfolio Health: ${stats.healthScore}/100 (${stats.healthLabel})
- Scans: ${stats.totalScans} in ${stats.periodDays}d | ${stats.allTimeScans} all-time | Last 7d: ${stats.last7dScans} vs prior 7d: ${stats.previous7dScans}
- Links (${stats.publishedLinksCount} published, ${stats.draftLinksCount} drafts, ${stats.staleLinksCount} stale, ${stats.smartRoutedLinksCount} smart-routed, ${stats.routingRuleCount} total rules):
  ${
    stats.links
      .slice(0, 8)
      .map(
        (l) =>
          `/id/${l.shortCode} [label="${l.label}", scans=${l.totalScans}, recent=${l.periodScans}, rules=${l.routingRulesCount}, topOS=${l.topDevice}, lastSeenDays=${l.lastScannedDaysAgo ?? "never"}, url=${l.destinationUrl}]`
      )
      .join("\n  ") || "No QR links yet"
  }
- Mailing Lists (${stats.ecosystem.mailingListsCount} lists, ${stats.ecosystem.activeSubscribersCount} active subscribers, ${stats.ecosystem.sentCampaignsCount} sent campaigns):
  ${
    stats.ecosystem.mailingLists
      .map(
        (ml) =>
          `List id="${ml.id}" name="${ml.name}" contacts=${ml.contactsCount} campaigns=${ml.campaignsCount}`
      )
      .join("\n  ") || "No mailing lists created yet"
  }
- Cross-Tool Micro-Assets:
  Business Profiles=${stats.ecosystem.menusCount} (${stats.ecosystem.menuScans} scans, ${stats.ecosystem.menuOrdersCount} orders), vCards=${stats.ecosystem.vcardsCount} (${stats.ecosystem.vcardScans} visits, ${stats.ecosystem.vcardLeadsCount} leads), Shorteners=${stats.ecosystem.shortenersCount} (${stats.ecosystem.shortenerClicks} clicks), Wi-Fi=${stats.ecosystem.wifiCount}, Verified Domains=${stats.ecosystem.verifiedDomainsCount}/${stats.ecosystem.customDomainsCount}
  Top Items: ${
    stats.ecosystem.topMicroItems
      .slice(0, 6)
      .map((m) => `${m.type} "${m.title}" (/slug/${m.slug}, ${m.scansCount} scans, ${m.active ? "live" : "draft"})`)
      .join(" | ") || "None"
  }
- Devices: iOS ${stats.deviceBreakdown.ios}, Android ${stats.deviceBreakdown.android}, Desktop ${stats.deviceBreakdown.desktop}
- Time Windows: Morning ${stats.timeOfDayBreakdown.morning}, Afternoon ${stats.timeOfDayBreakdown.afternoon}, Evening ${stats.timeOfDayBreakdown.evening}, Night ${stats.timeOfDayBreakdown.night}
- Top Countries: ${stats.topCountries.map((c) => `${c.country}(${c.count})`).join(", ") || "None"}
`,
  schema: copilotResponseSchema,
  fallback: ({ stats, question, mode }) => {
    const topLink = stats.links[0];
    const staleLink = stats.links.find(
      (l) => l.published && (l.lastScannedDaysAgo === null || l.lastScannedDaysAgo > 7)
    );
    const primaryList = stats.ecosystem.mailingLists[0];
    const peakWindow: "morning" | "afternoon" | "evening" =
      stats.timeOfDayBreakdown.afternoon >= stats.timeOfDayBreakdown.evening &&
      stats.timeOfDayBreakdown.afternoon >= stats.timeOfDayBreakdown.morning
        ? "afternoon"
        : stats.timeOfDayBreakdown.evening >= stats.timeOfDayBreakdown.morning
        ? "evening"
        : "morning";
    const peakLabel = peakWindow.charAt(0).toUpperCase() + peakWindow.slice(1);

    const wantsEmailDraft =
      /\b(email|broadcast|newsletter|relaunch message|subscriber message)\b/i.test(question) ||
      (/\b(draft|write|compose)\b/i.test(question) &&
        /\b(email|mail|broadcast|newsletter|campaign)\b/i.test(question));
    const wantsMailingAudit =
      /mail|list|subscriber|audience|contact/i.test(question) && !wantsEmailDraft;
    const wantsTimelineFunnel =
      /timeline|funnel|playbook|stage|sequence/i.test(question) &&
      !wantsEmailDraft &&
      !wantsMailingAudit;
    const wantsRoutingAudit =
      /rout|device|ios|android|timing|peak|stale|hour/i.test(question) &&
      !wantsEmailDraft &&
      !wantsTimelineFunnel;

    // Pattern 1: Mailing List Deep Audit (Table + Metrics + Function Console, NO forced email box)
    if (wantsMailingAudit) {
      return {
        headline: `Mailing Lists Breakdown (${stats.ecosystem.mailingListsCount} Lists · ${stats.ecosystem.activeSubscribersCount} Active Subscribers)`,
        answer:
          stats.ecosystem.mailingListsCount > 0
            ? `You currently run ${stats.ecosystem.mailingListsCount} mailing list${
                stats.ecosystem.mailingListsCount === 1 ? "" : "s"
              } holding ${stats.ecosystem.activeSubscribersCount} active subscribers with ${
                stats.ecosystem.sentCampaignsCount
              } sent campaigns. Meanwhile you also have ${stats.ecosystem.vcardLeadsCount} exchanged vCard leads and ${
                stats.allTimeScans
              } QR scans (${
                topLink ? `/id/${topLink.shortCode} leads with ${topLink.totalScans}` : "ready to funnel"
              }). Spin up a targeted campaign draft or segment new scan leads directly below.`
            : `You don't have any Customer Mailing Lists created yet, while holding ${stats.ecosystem.vcardLeadsCount} vCard leads and ${stats.allTimeScans} historical QR scans. Create your first Customer Mailing List right from the action console below to start capturing subscribers from QR scans.`,
        presentationStyle: "table_audit",
        blocks: [
          {
            kind: "metric_strip",
            title: "Audience & Broadcast Snapshot",
            metrics: [
              { label: "Mailing Lists", value: String(stats.ecosystem.mailingListsCount) },
              { label: "Active Subscribers", value: String(stats.ecosystem.activeSubscribersCount) },
              { label: "Sent Campaigns", value: String(stats.ecosystem.sentCampaignsCount) },
              {
                label: "Untapped vCard Leads",
                value: String(stats.ecosystem.vcardLeadsCount),
                hint: "Eligible to invite",
              },
            ],
          },
          ...(stats.ecosystem.mailingLists.length > 0
            ? [
                {
                  kind: "comparison_table" as const,
                  title: "Active Customer Mailing Lists",
                  columns: ["List Name", "Contacts", "Campaigns", "Status"],
                  rows: stats.ecosystem.mailingLists.map((ml) => [
                    ml.name,
                    String(ml.contactsCount),
                    String(ml.campaignsCount),
                    ml.contactsCount > 0 ? "Ready for Broadcast" : "Needs QR Lead Gate",
                  ]),
                },
              ]
            : [
                {
                  kind: "callout" as const,
                  title: "Zero Mailing Lists Provisioned",
                  note: "Use the Create Mailing List tool below to create a segmented subscriber list, then wire a QR signup link directly to it.",
                },
              ]),
        ],
        functionCalls: [
          ...(primaryList
            ? [
                {
                  id: "fn-save-list-draft",
                  tool: "save_mail_campaign_draft" as const,
                  label: `Save VIP Relaunch Draft into "${primaryList.name}"`,
                  description: `Creates an editable broadcast draft directly inside your "${primaryList.name}" mailing list.`,
                  params: {
                    listId: primaryList.id,
                    listName: primaryList.name,
                    subject: topLink
                      ? `Fresh update via /id/${topLink.shortCode}`
                      : "VIP Storefront & New Releases",
                    body: `<p>Hi {{firstName}},</p><p>Thanks for being part of <strong>${primaryList.name}</strong>! Check out our updated experience${
                      topLink ? ` via <strong>/id/${topLink.shortCode}</strong>` : ""
                    } today.</p>`,
                  },
                },
              ]
            : []),
          {
            id: "fn-new-list",
            tool: "create_mailing_list",
            label: "Create New Segmented List: QR VIPs",
            description: "Provisions a dedicated Customer Mailing List in your database for physical QR scanners.",
            params: {
              listName: "QR VIP Scanners",
            },
          },
          {
            id: "fn-nav-mailing",
            tool: "navigate_tool",
            label: "Open Mailing Lists Manager",
            description: "Inspect contacts, import CSVs, or send queued campaign drafts.",
            params: { section: "mailing" },
          },
        ],
      };
    }

    // Pattern 2: Broadcast Studio (Only when user asked for email/broadcast)
    if (wantsEmailDraft) {
      const targetName = primaryList?.name || "VIP Subscribers";
      const subject = topLink
        ? `New update live now — explore ${topLink.label || `/id/${topLink.shortCode}`}`
        : "Fresh updates & curated access inside";
      const draftBody = `Hi {{firstName}},\n\nThanks for staying connected with ${targetName}. We've just updated our featured destination${
        topLink ? ` (/id/${topLink.shortCode})` : ""
      } with new releases and instant mobile access.\n\nTap below to explore or reply directly to this email anytime.\n\nBest,\nDynamicQR Team`;

      return {
        headline: `Broadcast Studio Draft for ${targetName}`,
        answer: `Prepared a ready-to-save broadcast aimed at converting your ${stats.ecosystem.activeSubscribersCount} active subscribers and driving fresh ${peakLabel.toLowerCase()} traffic back into ${
          topLink ? `/id/${topLink.shortCode}` : "your flagship destination"
        }. Click Save Draft into Mailing List below to persist it straight into PostgreSQL.`,
        presentationStyle: "broadcast_studio",
        blocks: [
          {
            kind: "metric_strip",
            title: "Broadcast Reach Estimate",
            metrics: [
              { label: "Target List", value: targetName },
              { label: "Active Subscribers", value: String(stats.ecosystem.activeSubscribersCount) },
              { label: "Peak Send Window", value: peakLabel },
            ],
          },
        ],
        emailCampaignDraft: {
          subject,
          previewText: "Curated updates & direct mobile access inside.",
          body: draftBody,
          listId: primaryList?.id,
          listName: primaryList?.name,
        },
        functionCalls: [
          {
            id: "fn-persist-broadcast",
            tool: "save_mail_campaign_draft",
            label: primaryList
              ? `Save Broadcast Draft to "${primaryList.name}"`
              : "Create List & Save Broadcast Draft",
            description: "Writes this subject & HTML copy as a draft campaign in Customer Mailing Lists.",
            params: {
              listId: primaryList?.id,
              listName: primaryList?.name || "VIP Subscribers",
              subject,
              body: `<p>${draftBody.replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br/>")}</p>`,
            },
          },
          {
            id: "fn-open-mail",
            tool: "navigate_tool",
            label: "Open Mailing Lists Studio",
            description: "Review, edit formatting, and send your saved draft.",
            params: { section: "mailing" },
          },
        ],
      };
    }

    // Pattern 3: Routing / Stale Link Action Console
    if (wantsRoutingAudit) {
      return {
        headline: `Smart Routing & Link Velocity Console (${stats.smartRoutedLinksCount}/${stats.publishedLinksCount} Routed)`,
        answer: topLink
          ? `Traffic skews ${
              stats.deviceBreakdown.android >= stats.deviceBreakdown.ios ? "Android" : "iOS"
            } (${Math.max(stats.deviceBreakdown.android, stats.deviceBreakdown.ios)} hits) with peak activity in the ${peakLabel}. Only ${
              stats.smartRoutedLinksCount
            } of ${stats.publishedLinksCount} published links use Smart Routing, and ${
              stats.staleLinksCount
            } link${stats.staleLinksCount === 1 ? " is" : "s are"} stale (>7d idle). Execute the functions below to apply rules directly.`
          : "Publish a Dynamic QR link first so you can layer device-aware OS routing and schedule boosts.",
        presentationStyle: "action_console",
        blocks: [
          ...(stats.links.length > 0
            ? [
                {
                  kind: "comparison_table" as const,
                  title: "Top QR Links Audit",
                  columns: ["Shortcode", "Total", "7d/Period", "Rules", "Top OS"],
                  rows: stats.links
                    .slice(0, 5)
                    .map((l) => [
                      `/id/${l.shortCode}`,
                      String(l.totalScans),
                      String(l.periodScans),
                      String(l.routingRulesCount),
                      l.topDevice.toUpperCase(),
                    ]),
                },
              ]
            : []),
        ],
        functionCalls: [
          ...(topLink
            ? [
                {
                  id: "fn-mobile-split",
                  tool: "create_routing_rule" as const,
                  label: `Activate iOS + Android Rules on /id/${topLink.shortCode}`,
                  description: `Adds device-split waterfall rules onto your highest-traffic link (${topLink.totalScans} scans).`,
                  params: { shortCode: topLink.shortCode },
                },
                {
                  id: "fn-peak-boost",
                  tool: "create_timing_rule" as const,
                  label: `Schedule ${peakLabel} Boost on /id/${topLink.shortCode}`,
                  description: `Routes ${peakLabel.toLowerCase()} scanners via priority timeRange condition.`,
                  params: { shortCode: topLink.shortCode, window: peakWindow },
                },
              ]
            : [
                {
                  id: "fn-create-first-qr",
                  tool: "create_qr_draft" as const,
                  label: "Create Campaign QR Draft",
                  description: "Creates a ready-to-customize Dynamic QR draft in your workspace.",
                  params: {
                    title: "Peak Campaign QR",
                    destinationUrl: "https://example.com/offer",
                  },
                },
              ]),
          ...(staleLink
            ? [
                {
                  id: "fn-archive-stale",
                  tool: "archive_stale_links" as const,
                  label: `Archive Idle Link /id/${staleLink.shortCode}`,
                  description: "Moves the inactive link out of active metrics without deleting history.",
                  params: { shortCode: staleLink.shortCode },
                },
              ]
            : []),
        ],
      };
    }

    // Pattern 4: Timeline Playbook / General Strategy
    return {
      headline:
        mode === "playbook"
          ? "3-Stage Cross-Tool Growth Timeline"
          : `Strategic Synthesis: ${question.slice(0, 60)}`,
      answer: topLink
        ? `Your portfolio health is ${stats.healthScore}/100 (${stats.healthLabel}). Pairing /id/${topLink.shortCode} (${topLink.totalScans} scans) with ${stats.ecosystem.menusCount} Business Profile(s), ${stats.ecosystem.vcardsCount} vCard(s), and ${stats.ecosystem.activeSubscribersCount} active subscribers multiplies repeat visits across channels.`
        : `Your portfolio has ${stats.ecosystem.menusCount} Business Profiles, ${stats.ecosystem.vcardsCount} vCards, and ${stats.ecosystem.mailingListsCount} Mailing Lists. Use the sequenced plan & direct function triggers below to wire them together.`,
      presentationStyle: "timeline_playbook",
      blocks: [
        {
          kind: "timeline",
          title: "Compounded Rollout Sequence",
          steps: [
            {
              phase: "Phase 1 · Edge Capture",
              title: topLink ? `Optimize /id/${topLink.shortCode}` : "Launch Dynamic QR Asset",
              detail: topLink
                ? `Add ${peakLabel.toLowerCase()} & mobile OS routing rules (${stats.smartRoutedLinksCount}/${stats.publishedLinksCount} links routed today).`
                : "Create a Dynamic QR Draft linking physical traffic into a live digital storefront.",
            },
            {
              phase: "Phase 2 · Conversion",
              title: "Route to Business Profile / vCard",
              detail: `Convert ${peakLabel.toLowerCase()} traffic across ${stats.ecosystem.menusCount} storefronts and ${stats.ecosystem.vcardsCount} vCards (${stats.ecosystem.vcardLeadsCount} leads captured).`,
            },
            {
              phase: "Phase 3 · Retention",
              title: "Sync Customer Mailing Lists",
              detail: `Capture repeat buyers across ${stats.ecosystem.mailingListsCount} lists (${stats.ecosystem.activeSubscribersCount} active subscribers).`,
            },
          ],
        },
      ],
      functionCalls: [
        {
          id: "fn-timeline-qr",
          tool: "create_qr_draft",
          label: "Create Funnel QR Draft",
          description: "Creates a safe unpublished Dynamic QR draft ready to customize or route.",
          params: { title: "Cross-Tool Funnel QR", destinationUrl: topLink?.destinationUrl || "https://example.com" },
        },
        {
          id: "fn-timeline-shortener",
          tool: "create_shortener_draft",
          label: "Create Branded Shortener Draft",
          description: "Spins up a trackable /s/ deep link draft for social bios & broadcasts.",
          params: { title: "Campaign Shortlink", destinationUrl: topLink?.destinationUrl || "https://example.com" },
        },
        ...(topLink
          ? [
              {
                id: "fn-timeline-timing",
                tool: "create_timing_rule" as const,
                label: `Apply ${peakLabel} Boost Rule on /id/${topLink.shortCode}`,
                description: `Activates automated ${peakLabel.toLowerCase()} priority routing right now.`,
                params: { shortCode: topLink.shortCode, window: peakWindow },
              },
            ]
          : [
              {
                id: "fn-timeline-menu",
                tool: "navigate_tool" as const,
                label: "Open Business Profiles",
                description: "Review storefront spotlight items and checkout flows.",
                params: { section: "menu" as const },
              },
            ]),
      ],
    };
  },
};

registerPrompt("campaign-copilot.v1", copilotPrompt);
