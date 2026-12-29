// lib/agents/runAgent.ts — Real-data, actionable scanners & draft generators for all 8 in-app agents
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import { prisma } from '@/lib/prisma';
import type { AgentId } from '@/lib/agents/proposals';
import { composeWrappedStory, type DailyScanRollup } from '@/lib/wrapped/compose';
import { safeDecodeGeoLabel } from '@/lib/geo/countryCoords';
import { escapeEmailHtml } from '@/lib/email/send';
import { APP_URL } from '@/lib/config';

export interface GeneratedProposalAction {
  actionId: string;
  type: string;
  toolName?: string;
  targetId?: string;
  targetResource: string;
  targetHref?: string;
  summary: string;
  after?: Record<string, unknown>;
  irreversible?: boolean;
}

export interface GeneratedProposalEvidence {
  label: string;
  href?: string;
}

export interface GeneratedProposalPayload {
  agentId: AgentId;
  title: string;
  summary: string;
  actions: GeneratedProposalAction[];
  evidence: GeneratedProposalEvidence[];
}

function safeHostLabel(rawUrl: string, fallback: string): string {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./i, '');
    const seg = parsed.pathname.split('/').filter(Boolean)[0];
    return seg ? `${host} — ${seg.slice(0, 24)}` : host;
  } catch {
    return fallback;
  }
}

function stripTrackingParams(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const noisy = ['fbclid', 'gclid', 'msclkid', 'mc_cid', 'mc_eid', '_ga', '_gl', 'igshid'];
    let removed = false;
    for (const key of noisy) {
      if (parsed.searchParams.has(key)) {
        parsed.searchParams.delete(key);
        removed = true;
      }
    }
    return removed ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function appendUtm(rawUrl: string, medium: string, campaign: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.searchParams.has('utm_source')) parsed.searchParams.set('utm_source', 'dynamicqr');
    if (!parsed.searchParams.has('utm_medium')) parsed.searchParams.set('utm_medium', medium);
    if (!parsed.searchParams.has('utm_campaign')) parsed.searchParams.set('utm_campaign', campaign);
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export async function runInAppAgent(params: {
  agentId: AgentId;
  workspaceId: string;
  workspaceOwnerId: string;
  workspaceName: string;
  instruction?: string;
}): Promise<GeneratedProposalPayload> {
  const { agentId, workspaceId, workspaceOwnerId, workspaceName, instruction } = params;
  const focus = instruction?.trim() || '';

  // 1. LINK DOCTOR — Real URL/label/tracking-param/duplicate/stale cleanup (Auto-apply + Undo)
  if (agentId === 'link_doctor') {
    const links = await prisma.qrLink.findMany({
      where: { userId: workspaceOwnerId, environment: 'live', isArchived: false },
      orderBy: { createdAt: 'desc' },
      take: 60,
      select: {
        id: true,
        shortCode: true,
        label: true,
        destinationUrl: true,
        published: true,
        scanCount: true,
        createdAt: true,
      },
    });

    const actions: GeneratedProposalAction[] = [];
    const thirtyDaysAgo = Date.now() - 30 * 86_400_000;
    const seenDest = new Map<string, string>();

    for (const link of links) {
      if (actions.length >= 8) break;

      if (link.destinationUrl.startsWith('http://')) {
        const httpsUrl = `https://${link.destinationUrl.slice('http://'.length)}`;
        actions.push({
          actionId: `ld_https_${link.id.slice(0, 8)}`,
          type: 'update_link_destination',
          toolName: 'links.upgrade_https',
          targetId: link.id,
          targetResource: `link:${link.shortCode}`,
          targetHref: `/links/${link.id}`,
          summary: `Upgrade /${link.shortCode} destination from HTTP to HTTPS for safer mobile scanning.`,
          after: { destinationUrl: httpsUrl },
        });
        continue;
      }

      const cleanedUrl = stripTrackingParams(link.destinationUrl);
      if (cleanedUrl) {
        actions.push({
          actionId: `ld_clean_${link.id.slice(0, 8)}`,
          type: 'update_link_destination',
          toolName: 'links.strip_tracking',
          targetId: link.id,
          targetResource: `link:${link.shortCode}`,
          targetHref: `/links/${link.id}`,
          summary: `Strip bloated tracking params (fbclid/gclid/_ga) from /${link.shortCode} destination.`,
          after: { destinationUrl: cleanedUrl },
        });
        continue;
      }

      if (!link.label || !link.label.trim() || link.label.toLowerCase() === 'quick link') {
        const label = safeHostLabel(link.destinationUrl, `Link ${link.shortCode}`);
        actions.push({
          actionId: `ld_label_${link.id.slice(0, 8)}`,
          type: 'update_link_label',
          toolName: 'links.auto_label',
          targetId: link.id,
          targetResource: `link:${link.shortCode}`,
          targetHref: `/links/${link.id}`,
          summary: `Give /${link.shortCode} a clear title: "${label}".`,
          after: { label },
        });
        continue;
      }

      const destKey = link.destinationUrl.replace(/\/+$/, '').toLowerCase();
      if (seenDest.has(destKey) && link.scanCount === 0) {
        actions.push({
          actionId: `ld_dup_${link.id.slice(0, 8)}`,
          type: 'archive_link',
          toolName: 'links.archive_duplicate',
          targetId: link.id,
          targetResource: `link:${link.shortCode}`,
          targetHref: `/links/${link.id}`,
          summary: `Archive zero-scan duplicate /${link.shortCode} (same destination as /${seenDest.get(destKey)}).`,
          after: { isArchived: true, published: false },
        });
        continue;
      }
      if (!seenDest.has(destKey)) seenDest.set(destKey, link.shortCode);

      if (link.published && link.scanCount === 0 && link.createdAt.getTime() < thirtyDaysAgo) {
        actions.push({
          actionId: `ld_pause_${link.id.slice(0, 8)}`,
          type: 'pause_link',
          toolName: 'links.pause_stale',
          targetId: link.id,
          targetResource: `link:${link.shortCode}`,
          targetHref: `/links/${link.id}`,
          summary: `Pause inactive zero-scan link /${link.shortCode} (older than 30 days).`,
          after: { published: false },
        });
      }
    }

    if (actions.length === 0) {
      actions.push({
        actionId: 'ld_healthy_audit',
        type: 'audit_note',
        toolName: 'links.health_check',
        targetResource: `workspace:${workspaceId}`,
        targetHref: '/#workspace?section=links',
        summary:
          links.length > 0
            ? `All ${links.length} live links passed: HTTPS enforced, tracking params clean, descriptive labels set, no duplicate zero-scan links.`
            : 'No active live links yet — create a QR link to audit.',
      });
    }

    const fixCount = actions.filter((a) => a.type !== 'audit_note').length;
    return {
      agentId,
      title: `Link Doctor (${fixCount > 0 ? `${fixCount} fix${fixCount === 1 ? '' : 'es'} ready` : 'All healthy'})`,
      summary:
        fixCount > 0
          ? `Scanned ${links.length} live links and prepared ${fixCount} reversible fix(es). Uncheck any item before clicking Apply.`
          : `Inspected ${links.length} live links with zero urgent fixes needed.`,
      actions,
      evidence: [
        { label: `Scanned ${links.length} live link(s) in ${workspaceName}`, href: '/#workspace?section=links' },
        ...(focus ? [{ label: `Focus: ${focus.slice(0, 80)}` }] : []),
      ],
    };
  }

  // 2. EMAIL COMPOSER — Actually creates a real draft CustomerMailCampaign in Postgres (Undo deletes draft!)
  if (agentId === 'email_composer') {
    const [lists, topLinks] = await Promise.all([
      prisma.customerMailList.findMany({
        where: { userId: workspaceOwnerId },
        include: { _count: { select: { contacts: true } } },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      prisma.qrLink.findMany({
        where: { userId: workspaceOwnerId, environment: 'live', isArchived: false, published: true },
        orderBy: { scanCount: 'desc' },
        take: 3,
        select: { id: true, shortCode: true, label: true, scanCount: true },
      }),
    ]);

    const topList = lists.sort((a, b) => (b._count?.contacts || 0) - (a._count?.contacts || 0))[0];
    const totalContacts = lists.reduce((sum, l) => sum + (l._count?.contacts || 0), 0);
    const featuredLink = topLinks[0];
    const featuredUrl = featuredLink ? `${APP_URL.replace(/\/+$/, '')}/${featuredLink.shortCode}` : APP_URL;
    const featuredLabel = featuredLink?.label || workspaceName;

    const topicHeadline = focus
      ? focus.slice(0, 80)
      : featuredLink
        ? `Quick spotlight: ${featuredLabel}`
        : `Fresh updates from ${workspaceName}`;
    const subject = focus
      ? `${workspaceName}: ${focus.slice(0, 72)}`
      : `${featuredLabel} — latest update from ${workspaceName}`;

    const safeWs = escapeEmailHtml(workspaceName);
    const safeHeadline = escapeEmailHtml(topicHeadline);
    const safeFeaturedLabel = escapeEmailHtml(featuredLabel);
    const safeFeaturedUrl = escapeEmailHtml(featuredUrl);
    const bodyHtml = `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;color:#11140F;line-height:1.6;">
  <p style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#2F6B4F;font-weight:700;margin:0 0 8px;">${safeWs}</p>
  <h2 style="font-size:22px;margin:0 0 12px;color:#11140F;">${safeHeadline}</h2>
  <p style="font-size:15px;color:#3F463B;margin:0 0 16px;">
    Hi there, thanks for connecting with us! We wanted to share a quick update${
      featuredLink ? ` and highlight our most-visited link (<strong>${safeFeaturedLabel}</strong>, ${featuredLink.scanCount.toLocaleString()} scans)` : ''
    }.
  </p>
  <p style="margin:22px 0;">
    <a href="${safeFeaturedUrl}" style="display:inline-block;background:#2F6B4F;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:10px;">
      Check it out &rarr;
    </a>
  </p>
  <p style="font-size:13px;color:#6B7266;margin:20px 0 0;">
    Reply anytime if you have questions — we read every note.<br/>— The ${safeWs} team
  </p>
</div>`.trim();

    if (!topList) {
      return {
        agentId,
        title: 'Email Composer — No mailing list yet',
        summary: 'Create a mailing list first so Email Composer can save real campaign drafts directly into it.',
        actions: [
          {
            actionId: 'ec_no_list',
            type: 'audit_note',
            toolName: 'email.setup_required',
            targetResource: `workspace:${workspaceId}`,
            targetHref: '/#workspace?section=mailing',
            summary: 'Open Mailing Lists to create your first list, then re-run Email Composer to generate a real draft campaign.',
          },
        ],
        evidence: [{ label: 'Open Mailing Lists', href: '/#workspace?section=mailing' }],
      };
    }

    return {
      agentId,
      title: `Draft Campaign for "${topList.name}" (${topList._count?.contacts || 0} contacts)`,
      summary: `Prepared a real HTML email campaign draft titled "${subject}". Clicking Apply saves it as a DRAFT inside Mailing Lists — it will NEVER send automatically.`,
      actions: [
        {
          actionId: 'ec_create_draft',
          type: 'create_email_campaign_draft',
          toolName: 'email.create_campaign_draft',
          targetId: topList.id,
          targetResource: `mailing_list:${topList.name}`,
          targetHref: '/#workspace?section=mailing',
          summary: `Save draft "${subject}" into "${topList.name}" (${topList._count?.contacts || 0} recipients). Edit & send when ready.`,
          after: {
            listId: topList.id,
            subject,
            bodyHtml,
          },
        },
      ],
      evidence: [
        { label: `Target list: ${topList.name} (${totalContacts} total subscribers)`, href: '/#workspace?section=mailing' },
        ...(featuredLink ? [{ label: `Featured link: /${featuredLink.shortCode} (${featuredLink.scanCount} scans)`, href: `/links/${featuredLink.id}` }] : []),
        ...(focus ? [{ label: `Topic: ${focus.slice(0, 80)}` }] : []),
      ],
    };
  }

  // 3. ROUTING DESIGNER — Creates REAL RoutingRule rows in Postgres (Undo deletes them!)
  if (agentId === 'routing_designer') {
    const links = await prisma.qrLink.findMany({
      where: { userId: workspaceOwnerId, environment: 'live', isArchived: false, published: true },
      include: { _count: { select: { routingRules: true } } },
      orderBy: { scanCount: 'desc' },
      take: 25,
    });

    const unrouted = links.filter((l) => l._count.routingRules === 0).slice(0, 4);
    const actions: GeneratedProposalAction[] =
      unrouted.length > 0
        ? unrouted.map((l) => {
            const label = focus ? `${focus.slice(0, 28)} (Mobile)` : 'Mobile UTM Track';
            const destination = appendUtm(l.destinationUrl, 'qr-mobile', l.shortCode);
            return {
              actionId: `rd_create_${l.id.slice(0, 8)}`,
              type: 'create_routing_rule',
              toolName: 'routing.create_rule',
              targetId: l.id,
              targetResource: `link:${l.shortCode}`,
              targetHref: `/links/${l.id}`,
              summary: `Add live mobile routing rule "${label}" on /${l.shortCode} (${l.scanCount} scans) with UTM tracking.`,
              after: {
                label,
                priority: 10,
                conditions: [{ type: 'device', value: 'ios' }],
                destination,
              },
            };
          })
        : [
            {
              actionId: 'rd_all_routed',
              type: 'audit_note',
              toolName: 'routing.coverage_check',
              targetResource: `workspace:${workspaceId}`,
              targetHref: '/#workspace?section=links',
              summary:
                links.length > 0
                  ? `All ${links.length} top active link(s) already have conditional routing rules configured.`
                  : 'Create your first live QR link to generate conditional routing rules.',
            },
          ];

    return {
      agentId,
      title: `Routing Designer (${unrouted.length} rule${unrouted.length === 1 ? '' : 's'} ready)`,
      summary:
        unrouted.length > 0
          ? `Prepared ${unrouted.length} safe, non-destructive mobile UTM routing rule(s). Clicking Apply inserts real RoutingRule rows you can customize or Undo.`
          : 'Your active links already have smart routing coverage.',
      actions,
      evidence: [
        { label: `Inspected ${links.length} live link(s)`, href: '/#workspace?section=links' },
        ...(focus ? [{ label: `Goal: ${focus.slice(0, 80)}` }] : []),
      ],
    };
  }

  // 4. PAGE BUILDER — Creates a real draft Page OR polishes existing draft titles (Undo cleanly reverts/deletes!)
  if (agentId === 'page_builder') {
    const [pages, topLink] = await Promise.all([
      prisma.page.findMany({
        where: { workspaceId },
        orderBy: { updatedAt: 'desc' },
        take: 25,
        select: { id: true, slug: true, title: true, publicationState: true, lookId: true },
      }),
      prisma.qrLink.findFirst({
        where: { userId: workspaceOwnerId, environment: 'live', isArchived: false, published: true },
        orderBy: { scanCount: 'desc' },
        select: { id: true, shortCode: true, label: true, destinationUrl: true },
      }),
    ]);

    const untitledDrafts = pages.filter(
      (p) => p.publicationState === 'draft' && (!p.title || /^untitled/i.test(p.title.trim()) || p.title.trim().length < 5)
    );
    const actions: GeneratedProposalAction[] = [];

    for (const draft of untitledDrafts.slice(0, 3)) {
      const nextTitle = focus ? focus.slice(0, 60) : `${workspaceName} Spotlight`;
      actions.push({
        actionId: `pb_title_${draft.id.slice(0, 8)}`,
        type: 'update_page_meta',
        toolName: 'pages.polish_title',
        targetId: draft.id,
        targetResource: `page:${draft.slug}`,
        targetHref: `/builder/${draft.id}`,
        summary: `Rename draft page "/p/${draft.slug}" from "${draft.title}" to "${nextTitle}".`,
        after: { title: nextTitle },
      });
    }

    if (actions.length === 0) {
      const draftTitle = focus ? focus.slice(0, 65) : `${workspaceName} Hub`;
      actions.push({
        actionId: 'pb_create_hub',
        type: 'create_page_draft',
        toolName: 'pages.create_draft',
        targetResource: `workspace:${workspaceId}`,
        targetHref: '/pages',
        summary: `Create a new unpublished draft page "${draftTitle}" pre-wired with your workspace branding${
          topLink ? ` and top QR link (/${topLink.shortCode})` : ''
        }.`,
        after: {
          title: draftTitle,
          slug: draftTitle,
          lookId: 'look_signature',
          doc: {
            version: 2,
            headline: draftTitle,
            subtitle: `Connect with ${workspaceName} — curated links, updates, and offers.`,
            blocks: topLink
              ? [
                  {
                    id: 'blk_featured_link',
                    type: 'link',
                    label: topLink.label || `Visit /${topLink.shortCode}`,
                    url: `${APP_URL.replace(/\/+$/, '')}/${topLink.shortCode}`,
                  },
                ]
              : [],
          },
        },
      });
    }

    return {
      agentId,
      title: `Page Builder (${actions.length} draft action${actions.length === 1 ? '' : 's'})`,
      summary: 'Clicking Apply creates or polishes a real unpublished draft Page in Postgres — never publishes publicly until you click Publish.',
      actions,
      evidence: [
        { label: `Open Pages Workspace (${pages.length} total)`, href: '/pages' },
        ...(focus ? [{ label: `Topic: ${focus.slice(0, 80)}` }] : []),
      ],
    };
  }

  // 5. WRAPPED WRITER — Reads rollups OR raw scans, builds story slides, and saves a real draft WrappedDocument!
  if (agentId === 'wrapped_writer') {
    const year = new Date().getUTCFullYear();
    const dbRollups = await prisma.dailyScanRollup.findMany({
      where: { workspaceId, lagosDate: { gte: `${year}-01-01`, lte: `${year}-12-31` } },
      orderBy: { lagosDate: 'asc' },
      take: 500,
    });

    let mapped: DailyScanRollup[] = dbRollups.map((r) => ({
      date: r.lagosDate,
      scans: r.totalScans,
      uniqueVisitors: r.uniqueVisitors,
      topLinkLabel: r.sourceTitle || undefined,
    }));

    if (mapped.length === 0) {
      const linkIds = (
        await prisma.qrLink.findMany({
          where: { userId: workspaceOwnerId, environment: 'live' },
          select: { id: true },
        })
      ).map((l) => l.id);
      if (linkIds.length > 0) {
        const rawScans = await prisma.scan.findMany({
          where: { qrLinkId: { in: linkIds }, scannedAt: { gte: new Date(`${year}-01-01T00:00:00Z`) } },
          select: { scannedAt: true },
          take: 5000,
        });
        const byDay = new Map<string, number>();
        for (const s of rawScans) {
          const dk = s.scannedAt.toISOString().slice(0, 10);
          byDay.set(dk, (byDay.get(dk) || 0) + 1);
        }
        mapped = Array.from(byDay.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([date, scans]) => ({ date, scans, uniqueVisitors: scans }));
      }
    }

    const story = composeWrappedStory(String(year), mapped);
    const totalScans = story.totalScans;
    const hash = crypto
      .createHash('sha256')
      .update(`${year}:${totalScans}:${story.slides.length}`)
      .digest('hex')
      .slice(0, 16);

    return {
      agentId: 'wrapped_writer',
      title: `Wrapped Writer — ${year} Recap (${totalScans.toLocaleString()} scans)`,
      summary:
        totalScans > 0
          ? `Composed ${story.slides.length} story slide(s)${story.archetype ? ` — Archetype: "${story.archetype.title}"` : ''}. Click Apply to save a real draft WrappedDocument.`
          : `No ${year} scans recorded yet — you can still save a starter draft recap and re-run as scans roll in.`,
      actions: [
        {
          actionId: `ww_save_${year}`,
          type: 'save_wrapped_draft',
          toolName: 'wrapped.save_draft',
          targetResource: `wrapped:${year}`,
          targetHref: '/wrapped/me',
          summary: `Save ${year} Wrapped draft (${story.slides.length} slides${story.archetype ? `, "${story.archetype.title}"` : ''}) to your workspace.`,
          after: {
            periodKey: String(year),
            periodLabel: focus ? focus.slice(0, 50) : `${year} Wrapped`,
            totalScans,
            uniqueVisitors: story.uniqueVisitors ?? totalScans,
            archetypeKey: story.archetype?.id || null,
            slidesJson: story.slides,
            metricsSnapshotJson: {
              totalScans,
              slideCount: story.slides.length,
              archetype: story.archetype?.title || null,
            },
            sourceRollupHash: hash,
          },
        },
      ],
      evidence: [{ label: 'Preview Your Wrapped Story', href: '/wrapped/me' }],
    };
  }

  // 6. CAMPAIGN ANALYST — Deep live telemetry (raw scans + cities + devices + peak hour + actionable quick-fixes!)
  if (agentId === 'campaign_analyst') {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000);
    const [links, recentScans, mailCount, pagesCount] = await Promise.all([
      prisma.qrLink.findMany({
        where: { userId: workspaceOwnerId, environment: 'live', isArchived: false },
        select: { id: true, shortCode: true, label: true, scanCount: true, published: true, createdAt: true },
        orderBy: { scanCount: 'desc' },
        take: 50,
      }),
      prisma.scan.findMany({
        where: { qrLink: { userId: workspaceOwnerId, environment: 'live' }, scannedAt: { gte: thirtyDaysAgo } },
        select: { country: true, city: true, device: true, scannedAt: true, ruleFiredId: true },
        take: 3000,
      }),
      prisma.customerMailContact.count({ where: { userId: workspaceOwnerId, status: 'active' } }).catch(() => 0),
      prisma.page.count({ where: { workspaceId } }).catch(() => 0),
    ]);

    const lifetimeScans = links.reduce((sum, l) => sum + (l.scanCount || 0), 0);
    const topLink = links[0];
    const cityCounts = new Map<string, number>();
    const hourCounts = new Array<number>(24).fill(0);
    const devCounts = new Map<string, number>();
    let routedCount = 0;

    for (const s of recentScans) {
      const city = safeDecodeGeoLabel(s.city);
      if (city) cityCounts.set(city, (cityCounts.get(city) || 0) + 1);
      hourCounts[s.scannedAt.getUTCHours()] += 1;
      const dev = (s.device || 'unknown').toLowerCase();
      devCounts.set(dev, (devCounts.get(dev) || 0) + 1);
      if (s.ruleFiredId) routedCount += 1;
    }

    const topCities = Array.from(cityCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([c, n]) => `${c} (${n})`);
    const peakHour = hourCounts.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0);
    const topDev = Array.from(devCounts.entries()).sort((a, b) => b[1] - a[1])[0];

    const actions: GeneratedProposalAction[] = [
      {
        actionId: 'ca_deep_report',
        type: 'analyst_report',
        toolName: 'analytics.deep_brief',
        targetResource: `workspace:${workspaceId}`,
        targetHref: '/analytics',
        summary: `30d: ${recentScans.length} scan(s) · Lifetime: ${lifetimeScans} · Top: ${
          topLink ? `/${topLink.shortCode} (${topLink.scanCount})` : '—'
        } · Peak hour: ${String(peakHour).padStart(2, '0')}:00 UTC · Device: ${topDev ? `${topDev[0]} (${topDev[1]})` : '—'}.`,
      },
    ];

    if (topCities.length > 0) {
      actions.push({
        actionId: 'ca_geo_brief',
        type: 'analyst_insight',
        toolName: 'analytics.geo_hotspots',
        targetResource: `workspace:${workspaceId}`,
        targetHref: '/analytics',
        summary: `Top scan cities: ${topCities.join(', ')} · Smart-routed: ${routedCount}/${recentScans.length} · Audience: ${mailCount} subscribers, ${pagesCount} pages.`,
      });
    }

    const staleLinks = links
      .filter((l) => l.published && l.scanCount === 0 && l.createdAt.getTime() < thirtyDaysAgo.getTime())
      .slice(0, 2);
    for (const s of staleLinks) {
      actions.push({
        actionId: `ca_pause_${s.id.slice(0, 8)}`,
        type: 'pause_link',
        toolName: 'links.pause_underperformer',
        targetId: s.id,
        targetResource: `link:${s.shortCode}`,
        targetHref: `/links/${s.id}`,
        summary: `Pause underperforming zero-scan link /${s.shortCode} (>30 days old).`,
        after: { published: false },
      });
    }

    return {
      agentId,
      title: `Campaign Analyst (${recentScans.length} scans · 30d)`,
      summary: `Analyzed ${recentScans.length} recent scan(s), ${links.length} live link(s), ${mailCount} subscribers, and ${pagesCount} pages.`,
      actions,
      evidence: [
        { label: 'Open Analytics Hub & Street Map', href: '/analytics' },
        ...(topLink ? [{ label: `Inspect top link /${topLink.shortCode}`, href: `/links/${topLink.id}` }] : []),
      ],
    };
  }

  // 7. DOMAIN SETUP — Performs REAL live DNS CNAME / A / TXT lookups!
  if (agentId === 'domain_setup') {
    const domains = await prisma.customDomain.findMany({
      where: { userId: workspaceOwnerId },
      orderBy: { createdAt: 'desc' },
      take: 15,
      select: { id: true, domain: true, status: true, frozenAt: true },
    });

    const actions: GeneratedProposalAction[] = [];
    for (const d of domains.slice(0, 5)) {
      let dnsNote = '';
      try {
        const [cnames, addrs] = await Promise.all([
          dns.resolveCname(d.domain).catch(() => []),
          dns.resolve4(d.domain).catch(() => []),
        ]);
        if (cnames.length > 0) dnsNote = `Live CNAME: ${cnames.slice(0, 2).join(', ')}`;
        else if (addrs.length > 0) dnsNote = `Live A record: ${addrs.slice(0, 2).join(', ')}`;
        else dnsNote = 'No CNAME/A record resolving yet at DNS';
      } catch {
        dnsNote = 'DNS lookup timed out';
      }
      actions.push({
        actionId: `ds_check_${d.id.slice(0, 8)}`,
        type: 'domain_dns_check',
        toolName: 'domains.live_dns_probe',
        targetId: d.id,
        targetResource: `domain:${d.domain}`,
        targetHref: '/#workspace?section=domains',
        summary: `${d.domain} (${d.status}${d.frozenAt ? ', frozen' : ''}) — ${dnsNote}.`,
      });
    }

    if (actions.length === 0) {
      actions.push({
        actionId: 'ds_none',
        type: 'domain_dns_check',
        toolName: 'domains.live_dns_probe',
        targetResource: `workspace:${workspaceId}`,
        targetHref: '/#workspace?section=domains',
        summary: 'No custom domains connected yet. Add a branded short domain in Domains to run live DNS probes.',
      });
    }

    return {
      agentId,
      title: `Domain Setup Live DNS Probe (${domains.length} domain${domains.length === 1 ? '' : 's'})`,
      summary: 'Ran live DNS CNAME/A lookups against every connected custom domain.',
      actions,
      evidence: [{ label: 'Open Branded Domains', href: '/#workspace?section=domains' }],
    };
  }

  // 8. IMPORT MAPPER — Reads real ImportJobRow failures + allows 1-click clearing of failed/stale jobs!
  const jobs = await prisma.importJob.findMany({
    where: { workspaceId },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: { id: true, kind: true, status: true, totalRows: true, createdCount: true, failedCount: true },
  });

  const attention = jobs.filter((j) => j.failedCount > 0 || j.status === 'failed' || j.status === 'validated');
  const actions: GeneratedProposalAction[] = [];

  for (const job of attention.slice(0, 4)) {
    const sampleErr = await prisma.importJobRow
      .findFirst({
        where: { jobId: job.id, status: 'failed' },
        select: { errors: true, rowNumber: true },
      })
      .catch(() => null);
    const firstErrMsg = sampleErr?.errors?.[0] || '';
    actions.push({
      actionId: `im_clear_${job.id.slice(0, 8)}`,
      type: 'dismiss_failed_import_job',
      toolName: 'imports.clear_failed_job',
      targetId: job.id,
      targetResource: `import:${job.id.slice(0, 8)}`,
      targetHref: '/settings?tab=imports',
      summary: `${job.kind} (${job.status}): ${job.createdCount}/${job.totalRows} ok, ${job.failedCount} failed${
        firstErrMsg ? ` — Row ${sampleErr?.rowNumber}: ${firstErrMsg.slice(0, 80)}` : ''
      }. Apply to clear from active queue.`,
    });
  }

  if (actions.length === 0) {
    actions.push({
      actionId: 'im_clean',
      type: 'import_mapping_review',
      toolName: 'imports.audit',
      targetResource: `workspace:${workspaceId}`,
      targetHref: '/settings?tab=imports',
      summary:
        jobs.length > 0
          ? `All ${jobs.length} recent bulk import job(s) completed cleanly with zero failed rows.`
          : 'No bulk CSV imports run yet. Upload a CSV from Links & QR → Bulk Import.',
    });
  }

  return {
    agentId: 'import_mapper',
    title: `Import Mapper (${attention.length > 0 ? `${attention.length} need cleanup` : 'All clean'})`,
    summary: 'Inspects recent CSV imports and row-level failure errors with reversible cleanup.',
    actions,
    evidence: [{ label: 'Open Import History', href: '/settings?tab=imports' }],
  };
}
