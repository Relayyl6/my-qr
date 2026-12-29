import { prisma } from "@/lib/prisma";

export interface AggregatedStatsBlob {
  periodDays: number;
  totalLinks: number;
  publishedLinksCount: number;
  draftLinksCount: number;
  totalScans: number;
  allTimeScans: number;
  last7dScans: number;
  previous7dScans: number;
  velocityDeltaPct: number;
  routingRuleCount: number;
  smartRoutedLinksCount: number;
  healthScore: number;
  healthLabel: "Strong" | "Healthy" | "Needs Boost";
  deviceBreakdown: {
    ios: number;
    android: number;
    desktop: number;
  };
  timeOfDayBreakdown: {
    morning: number;   // 6am - 12pm
    afternoon: number; // 12pm - 6pm
    evening: number;   // 6pm - 12am
    night: number;     // 12am - 6am
  };
  topCountries: Array<{
    country: string;
    count: number;
  }>;
  ecosystem: {
    vcardsCount: number;
    vcardScans: number;
    vcardLeadsCount: number;
    menusCount: number;
    menuScans: number;
    menuOrdersCount: number;
    shortenersCount: number;
    shortenerClicks: number;
    wifiCount: number;
    wifiScans: number;
    mailingListsCount: number;
    activeSubscribersCount: number;
    sentCampaignsCount: number;
    customDomainsCount: number;
    verifiedDomainsCount: number;
    mailingLists: Array<{
      id: string;
      name: string;
      contactsCount: number;
      campaignsCount: number;
    }>;
    topMicroItems: Array<{
      id: string;
      slug: string;
      title: string;
      type: string;
      scansCount: number;
      active: boolean;
    }>;
  };
  links: Array<{
    id: string;
    shortCode: string;
    label: string | null;
    destinationUrl: string;
    published: boolean;
    routingRulesCount: number;
    customDomain: string | null;
    totalScans: number;
    periodScans: number;
    topDevice: string;
    lastScannedDaysAgo: number | null;
  }>;
  staleLinksCount: number;
}

export async function aggregateUserScans(
  userId: string,
  days = 30
): Promise<AggregatedStatsBlob> {
  const now = Date.now();
  const sinceDate = new Date(now - days * 24 * 60 * 60 * 1000);
  const sevenDaysAgoMs = now - 7 * 24 * 60 * 60 * 1000;
  const fourteenDaysAgoMs = now - 14 * 24 * 60 * 60 * 1000;

  const [links, microItems, mailLists, activeSubscribersCount, sentCampaignsCount, customDomains] =
    await Promise.all([
      prisma.qrLink.findMany({
        where: { userId, environment: "live", isArchived: false },
        include: {
          customDomain: { select: { domain: true, status: true } },
          _count: { select: { routingRules: true } },
          scans: {
            where: {
              scannedAt: { gte: sinceDate },
              OR: [{ ruleFiredId: null }, { NOT: { ruleFiredId: { startsWith: "click:" } } }],
            },
            select: {
              scannedAt: true,
              device: true,
              country: true,
            },
          },
        },
        orderBy: { scanCount: "desc" },
      }),
      prisma.microSaasItem.findMany({
        where: { userId },
        select: { id: true, slug: true, title: true, type: true, scansCount: true, spec: true, active: true },
        orderBy: { scansCount: "desc" },
      }),
      prisma.customerMailList.findMany({
        where: { userId },
        include: {
          _count: {
            select: {
              contacts: true,
              campaigns: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.customerMailContact.count({ where: { userId, status: "active" } }),
      prisma.customerMailCampaign.count({ where: { userId, status: "sent" } }),
      prisma.customDomain.findMany({
        where: { userId },
        select: { status: true },
      }),
    ]);

  let totalScansInPeriod = 0;
  let allTimeScans = 0;
  let last7dScans = 0;
  let previous7dScans = 0;
  let routingRuleCount = 0;
  let smartRoutedLinksCount = 0;

  const deviceCounts: Record<string, number> = { ios: 0, android: 0, desktop: 0 };
  const timeCounts = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  const countryMap: Record<string, number> = {};

  const linkSummaries = links.map((link) => {
    const periodScans = link.scans.length;
    totalScansInPeriod += periodScans;
    allTimeScans += link.scanCount;

    const rulesCount = link._count?.routingRules ?? 0;
    routingRuleCount += rulesCount;
    if (rulesCount > 0) smartRoutedLinksCount++;

    const linkDevices: Record<string, number> = {};
    for (const scan of link.scans) {
      const scanMs = new Date(scan.scannedAt).getTime();
      if (scanMs >= sevenDaysAgoMs) last7dScans++;
      else if (scanMs >= fourteenDaysAgoMs) previous7dScans++;

      const rawDev = scan.device?.toLowerCase() || "desktop";
      const osLower = (scan as { os?: string | null }).os?.toLowerCase() || "";
      const dev =
        rawDev === "mobile" || rawDev === "tablet"
          ? osLower.includes("ios") || osLower.includes("iphone") || osLower.includes("ipad")
            ? "ios"
            : osLower.includes("android")
            ? "android"
            : "ios"
          : rawDev;
      linkDevices[dev] = (linkDevices[dev] || 0) + 1;
      if (Object.hasOwn(deviceCounts, dev)) {
        deviceCounts[dev]++;
      } else {
        deviceCounts.desktop++;
      }

      if (scan.country) {
        const c = scan.country.trim().toUpperCase();
        if (c) countryMap[c] = (countryMap[c] || 0) + 1;
      }

      const hour = new Date(scan.scannedAt.getTime() + 3_600_000).getUTCHours();
      if (hour >= 6 && hour < 12) timeCounts.morning++;
      else if (hour >= 12 && hour < 18) timeCounts.afternoon++;
      else if (hour >= 18 && hour < 24) timeCounts.evening++;
      else timeCounts.night++;
    }

    let topDevice = "desktop";
    let maxDevCount = 0;
    for (const [dev, count] of Object.entries(linkDevices)) {
      if (count > maxDevCount) {
        maxDevCount = count;
        topDevice = dev;
      }
    }

    const lastScannedDaysAgo = link.lastScannedAt
      ? Math.floor((now - new Date(link.lastScannedAt).getTime()) / (1000 * 60 * 60 * 24))
      : null;

    return {
      id: link.id,
      shortCode: link.shortCode,
      label: link.label,
      destinationUrl: link.destinationUrl,
      published: link.published,
      routingRulesCount: rulesCount,
      customDomain: link.customDomain?.domain ?? null,
      totalScans: link.scanCount,
      periodScans,
      topDevice,
      lastScannedDaysAgo,
    };
  });

  const staleLinksCount = linkSummaries.filter(
    (l) => l.published && (l.lastScannedDaysAgo === null || l.lastScannedDaysAgo > 7)
  ).length;
  const publishedLinksCount = linkSummaries.filter((l) => l.published).length;
  const draftLinksCount = linkSummaries.length - publishedLinksCount;

  // Cross-tool ecosystem rollup
  const ecosystem = {
    vcardsCount: 0,
    vcardScans: 0,
    vcardLeadsCount: 0,
    menusCount: 0,
    menuScans: 0,
    menuOrdersCount: 0,
    shortenersCount: 0,
    shortenerClicks: 0,
    wifiCount: 0,
    wifiScans: 0,
    mailingListsCount: mailLists.length,
    activeSubscribersCount,
    sentCampaignsCount,
    customDomainsCount: customDomains.length,
    verifiedDomainsCount: customDomains.filter((d) => d.status === "verified").length,
    mailingLists: mailLists.map((ml) => ({
      id: ml.id,
      name: ml.name,
      contactsCount: ml._count.contacts,
      campaignsCount: ml._count.campaigns,
    })),
    topMicroItems: microItems.slice(0, 12).map((item) => ({
      id: item.id,
      slug: item.slug,
      title: item.title,
      type: item.type,
      scansCount: item.scansCount || 0,
      active: Boolean(item.active),
    })),
  };

  for (const item of microItems) {
    const spec = (item.spec as any) || {};
    if (item.type === "vcard") {
      ecosystem.vcardsCount++;
      ecosystem.vcardScans += item.scansCount || 0;
      if (Array.isArray(spec.leads)) ecosystem.vcardLeadsCount += spec.leads.length;
    } else if (item.type === "menu") {
      ecosystem.menusCount++;
      ecosystem.menuScans += item.scansCount || 0;
      if (Array.isArray(spec.orders)) ecosystem.menuOrdersCount += spec.orders.length;
    } else if (item.type === "shortener") {
      ecosystem.shortenersCount++;
      ecosystem.shortenerClicks += item.scansCount || 0;
    } else if (item.type === "wifi") {
      ecosystem.wifiCount++;
      ecosystem.wifiScans += item.scansCount || 0;
    }
  }

  const topCountries = Object.entries(countryMap)
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const velocityDeltaPct =
    previous7dScans > 0
      ? Math.round(((last7dScans - previous7dScans) / previous7dScans) * 100)
      : last7dScans > 0
      ? 100
      : 0;

  // Transparent 0-100 Portfolio Health Score
  const mobileScans = (deviceCounts.ios || 0) + (deviceCounts.android || 0);
  const mobilePct = totalScansInPeriod > 0 ? mobileScans / totalScansInPeriod : 0;
  const freshRatio =
    publishedLinksCount > 0 ? Math.max(0, publishedLinksCount - staleLinksCount) / publishedLinksCount : 0;
  const routingRatio = publishedLinksCount > 0 ? smartRoutedLinksCount / publishedLinksCount : 0;

  let score = 15; // base setup
  if (allTimeScans > 0) score += 15;
  if (last7dScans > 0) score += 15;
  score += Math.round(freshRatio * 20);
  score += Math.round(Math.min(1, routingRatio * 2) * 15);
  score += Math.round(mobilePct * 10);
  if (ecosystem.vcardLeadsCount + activeSubscribersCount + ecosystem.menuOrdersCount > 0) score += 5;
  if (ecosystem.verifiedDomainsCount > 0) score += 5;
  const healthScore = Math.max(10, Math.min(100, score));
  const healthLabel: "Strong" | "Healthy" | "Needs Boost" =
    healthScore >= 75 ? "Strong" : healthScore >= 48 ? "Healthy" : "Needs Boost";

  return {
    periodDays: days,
    totalLinks: links.length,
    publishedLinksCount,
    draftLinksCount,
    totalScans: totalScansInPeriod,
    allTimeScans,
    last7dScans,
    previous7dScans,
    velocityDeltaPct,
    routingRuleCount,
    smartRoutedLinksCount,
    healthScore,
    healthLabel,
    deviceBreakdown: deviceCounts as { ios: number; android: number; desktop: number },
    timeOfDayBreakdown: timeCounts,
    topCountries,
    ecosystem,
    links: linkSummaries,
    staleLinksCount,
  };
}
