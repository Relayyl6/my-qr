// lib/agents/runAgent.ts — Deterministic, real-data workspace scanners for all 8 registered in-app agents
import { prisma } from '@/lib/prisma';
import type { AgentId } from '@/lib/agents/proposals';
import { composeWrappedStory, type DailyScanRollup } from '@/lib/wrapped/compose';

export interface GeneratedProposalAction {
  actionId: string;
  type: string;
  toolName?: string;
  targetId?: string;
  targetResource: string;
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

export async function runInAppAgent(params: {
  agentId: AgentId;
  workspaceId: string;
  workspaceOwnerId: string;
  workspaceName: string;
  instruction?: string;
}): Promise<GeneratedProposalPayload> {
  const { agentId, workspaceId, workspaceOwnerId, workspaceName, instruction } = params;

  if (agentId === 'link_doctor') {
    const links = await prisma.qrLink.findMany({
      where: { userId: workspaceOwnerId, environment: 'live', isArchived: false },
      orderBy: { createdAt: 'desc' },
      take: 40,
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

    for (const link of links) {
      if (actions.length >= 6) break;

      if (link.destinationUrl.startsWith('http://')) {
        const httpsUrl = `https://${link.destinationUrl.slice('http://'.length)}`;
        actions.push({
          actionId: `ld_https_${link.id.slice(0, 8)}`,
          type: 'update_link_destination',
          toolName: 'qr.propose_style',
          targetId: link.id,
          targetResource: `link:${link.shortCode}`,
          summary: `Upgrade /${link.shortCode} destination from HTTP to HTTPS`,
          after: { destinationUrl: httpsUrl },
        });
        continue;
      }

      if (!link.label || !link.label.trim()) {
        const label = safeHostLabel(link.destinationUrl, `Link ${link.shortCode}`);
        actions.push({
          actionId: `ld_label_${link.id.slice(0, 8)}`,
          type: 'update_link_label',
          toolName: 'links.list',
          targetId: link.id,
          targetResource: `link:${link.shortCode}`,
          summary: `Add missing label "${label}" to /${link.shortCode}`,
          after: { label },
        });
        continue;
      }

      if (link.published && link.scanCount === 0 && link.createdAt.getTime() < thirtyDaysAgo) {
        actions.push({
          actionId: `ld_pause_${link.id.slice(0, 8)}`,
          type: 'pause_link',
          targetId: link.id,
          targetResource: `link:${link.shortCode}`,
          summary: `Pause inactive zero-scan link /${link.shortCode} (>30d old)`,
          after: { published: false },
        });
      }
    }

    if (actions.length === 0) {
      actions.push({
        actionId: 'ld_healthy_audit',
        type: 'audit_note',
        targetResource: `workspace:${workspaceId}`,
        summary:
          links.length > 0
            ? `All ${links.length} active links use HTTPS, have labels, and show no stale zero-scan anomalies.`
            : 'No active live links found yet. Create a QR link and run Link Doctor again to audit health.',
      });
    }

    return {
      agentId,
      title: `Link Doctor Audit (${links.length} links scanned)`,
      summary:
        actions[0]?.type === 'audit_note'
          ? 'Health check completed with zero urgent fixes needed.'
          : `Found ${actions.length} actionable link fix(es) ready to review, apply, and undo if needed.`,
      actions,
      evidence: [
        { label: `Scanned ${links.length} live link(s) in ${workspaceName}`, href: '/#workspace' },
        ...(instruction ? [{ label: `Focus: ${instruction.slice(0, 80)}` }] : []),
      ],
    };
  }

  if (agentId === 'campaign_analyst') {
    const [links, rollups] = await Promise.all([
      prisma.qrLink.findMany({
        where: { userId: workspaceOwnerId, environment: 'live', isArchived: false },
        select: { id: true, shortCode: true, label: true, scanCount: true, published: true },
        orderBy: { scanCount: 'desc' },
        take: 50,
      }),
      prisma.dailyScanRollup.findMany({
        where: {
          workspaceId,
          lagosDate: { gte: new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10) },
        },
        select: { totalScans: true, uniqueVisitors: true, lagosDate: true, byDevice: true },
        take: 500,
      }),
    ]);

    const lifetimeScans = links.reduce((sum, l) => sum + (l.scanCount || 0), 0);
    const periodScans = rollups.reduce((sum, r) => sum + r.totalScans, 0);
    const topLink = links[0];
    const zeroScanCount = links.filter((l) => (l.scanCount || 0) === 0).length;

    const actions: GeneratedProposalAction[] = [
      {
        actionId: 'ca_summary',
        type: 'analyst_report',
        toolName: 'analytics.query',
        targetResource: `workspace:${workspaceId}`,
        summary: `30-day rollup: ${periodScans} scans across ${links.length} active links (${lifetimeScans} lifetime).${
          topLink ? ` Top performer: /${topLink.shortCode} (${topLink.scanCount} scans).` : ''
        }`,
      },
    ];

    if (zeroScanCount > 0) {
      actions.push({
        actionId: 'ca_zero_scan_alert',
        type: 'analyst_insight',
        targetResource: `workspace:${workspaceId}`,
        summary: `${zeroScanCount} active link(s) currently have 0 recorded scans — check print placement or run Link Doctor.`,
      });
    }

    return {
      agentId,
      title: `Campaign Analyst Snapshot (${periodScans} 30d scans)`,
      summary: 'Read-only performance digest generated from live workspace links and 30-day scan rollups.',
      actions,
      evidence: [
        { label: `Open Analytics Hub`, href: '/analytics' },
        { label: `${links.length} active link(s) analyzed` },
      ],
    };
  }

  if (agentId === 'routing_designer') {
    const links = await prisma.qrLink.findMany({
      where: { userId: workspaceOwnerId, environment: 'live', isArchived: false },
      include: { _count: { select: { routingRules: true } } },
      orderBy: { scanCount: 'desc' },
      take: 25,
    });

    const unrouted = links.filter((l) => l._count.routingRules === 0).slice(0, 4);
    const actions: GeneratedProposalAction[] =
      unrouted.length > 0
        ? unrouted.map((l) => ({
            actionId: `rd_rule_${l.id.slice(0, 8)}`,
            type: 'routing_recommendation',
            toolName: 'links.propose_routing_rule',
            targetId: l.id,
            targetResource: `link:${l.shortCode}`,
            summary: `Add iOS / Android & peak-hour fallback routing rules to /${l.shortCode} (${l.scanCount} scans, currently 0 rules).`,
          }))
        : [
            {
              actionId: 'rd_all_routed',
              type: 'routing_recommendation',
              targetResource: `workspace:${workspaceId}`,
              summary:
                links.length > 0
                  ? 'All top active links already have conditional routing rules configured.'
                  : 'Create your first dynamic link to design device, geo, or time-based routing rules.',
            },
          ];

    return {
      agentId,
      title: `Routing Designer Plan (${unrouted.length} candidate${unrouted.length === 1 ? '' : 's'})`,
      summary: 'Identifies high-traffic links without conditional routing rules for mobile/OS or schedule optimization.',
      actions,
      evidence: [
        { label: `Inspected ${links.length} active link(s)`, href: '/#workspace' },
        ...(instruction ? [{ label: `Goal: ${instruction.slice(0, 80)}` }] : []),
      ],
    };
  }

  if (agentId === 'page_builder') {
    const pages = await prisma.page.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: 'desc' },
      take: 25,
      select: { id: true, slug: true, title: true, publicationState: true, lookId: true },
    });

    const drafts = pages.filter((p) => p.publicationState === 'draft').slice(0, 4);
    const actions: GeneratedProposalAction[] =
      drafts.length > 0
        ? drafts.map((p) => ({
            actionId: `pb_draft_${p.id.slice(0, 8)}`,
            type: 'page_draft_review',
            toolName: 'pages.propose_draft',
            targetId: p.id,
            targetResource: `page:${p.slug}`,
            summary: `Review draft page "${p.title}" (/p/${p.slug}, Look: ${p.lookId}) and publish when ready.`,
          }))
        : [
            {
              actionId: 'pb_overview',
              type: 'page_draft_review',
              targetResource: `workspace:${workspaceId}`,
              summary:
                pages.length > 0
                  ? `All ${pages.length} workspace page(s) are already beyond draft state.`
                  : 'No pages yet — pick one of the 50 templates in Pages to generate your first draft.',
            },
          ];

    return {
      agentId,
      title: `Page Builder Review (${pages.length} page${pages.length === 1 ? '' : 's'})`,
      summary: 'Surfaces unpublished page drafts and template/Look readiness recommendations.',
      actions,
      evidence: [
        { label: 'Open Pages Workspace', href: '/pages' },
        { label: `${drafts.length} draft(s) found` },
      ],
    };
  }

  if (agentId === 'import_mapper') {
    const jobs = await prisma.importJob.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, kind: true, status: true, totalRows: true, createdCount: true, failedCount: true },
    });

    const attention = jobs.filter((j) => j.failedCount > 0 || j.status === 'validated' || j.status === 'failed');
    const actions: GeneratedProposalAction[] =
      attention.length > 0
        ? attention.slice(0, 4).map((j) => ({
            actionId: `im_job_${j.id.slice(0, 8)}`,
            type: 'import_mapping_review',
            toolName: 'import.propose_column_mapping',
            targetId: j.id,
            targetResource: `import:${j.id.slice(0, 8)}`,
            summary: `Import ${j.kind} (${j.status}): ${j.createdCount}/${j.totalRows} created, ${j.failedCount} failed — inspect column mapping or apply draft.`,
          }))
        : [
            {
              actionId: 'im_clean',
              type: 'import_mapping_review',
              targetResource: `workspace:${workspaceId}`,
              summary:
                jobs.length > 0
                  ? `All ${jobs.length} recent import job(s) completed without mapping errors.`
                  : 'No bulk import jobs recorded yet. Upload a CSV via Settings → Import History or POST /api/v1/imports.',
            },
          ];

    return {
      agentId,
      title: `Import Mapper Check (${jobs.length} job${jobs.length === 1 ? '' : 's'})`,
      summary: 'Reviews bulk CSV import jobs for unmapped columns, draft jobs, or row errors.',
      actions,
      evidence: [{ label: 'Open Import History', href: '/settings?tab=imports' }],
    };
  }

  if (agentId === 'email_composer') {
    const lists = await prisma.customerMailList.findMany({
      where: { userId: workspaceOwnerId },
      include: { _count: { select: { contacts: true } } },
      take: 10,
    });

    const totalContacts = lists.reduce((sum, l) => sum + (l._count?.contacts || 0), 0);
    const topList = lists[0];
    const actions: GeneratedProposalAction[] = [
      {
        actionId: 'ec_broadcast_outline',
        type: 'email_draft_outline',
        toolName: 'email.propose_broadcast_draft',
        targetResource: topList ? `mailing_list:${topList.id}` : `workspace:${workspaceId}`,
        summary:
          totalContacts > 0
            ? `Draft campaign outline ready for ${totalContacts} subscriber(s) across ${lists.length} list(s) — never sends without explicit human approval.`
            : 'No subscribers captured yet. Connect a mailing list block to a QR page or vCard to build an audience before sending broadcasts.',
      },
    ];

    return {
      agentId,
      title: `Email Composer Draft Brief (${totalContacts} contacts)`,
      summary: 'Read-only broadcast outline aligned with your active mailing lists. Emails never send automatically.',
      actions,
      evidence: [
        { label: `${lists.length} mailing list(s) inspected` },
        ...(instruction ? [{ label: `Topic: ${instruction.slice(0, 80)}` }] : []),
      ],
    };
  }

  if (agentId === 'domain_setup') {
    const domains = await prisma.customDomain.findMany({
      where: { userId: workspaceOwnerId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, domain: true, status: true, frozenAt: true },
    });

    const pending = domains.filter((d) => d.status !== 'verified' && d.status !== 'active');
    const actions: GeneratedProposalAction[] =
      pending.length > 0
        ? pending.slice(0, 5).map((d) => ({
            actionId: `ds_dns_${d.id.slice(0, 8)}`,
            type: 'domain_dns_check',
            toolName: 'domains.diagnose_dns',
            targetId: d.id,
            targetResource: `domain:${d.domain}`,
            summary: `Domain ${d.domain} is "${d.status}"${d.frozenAt ? ' (frozen)' : ''} — verify CNAME & TXT records at your DNS registrar.`,
          }))
        : [
            {
              actionId: 'ds_ok',
              type: 'domain_dns_check',
              targetResource: `workspace:${workspaceId}`,
              summary:
                domains.length > 0
                  ? `All ${domains.length} custom domain(s) are verified and active.`
                  : 'No custom domains connected yet. Add a branded short domain in the Domains workspace.',
            },
          ];

    return {
      agentId,
      title: `Domain Setup Diagnostics (${domains.length} domain${domains.length === 1 ? '' : 's'})`,
      summary: 'Inspects CNAME, TXT verification, and freeze status across connected custom domains.',
      actions,
      evidence: [{ label: `${pending.length} domain(s) need DNS verification`, href: '/#workspace' }],
    };
  }

  // wrapped_writer (read-only)
  const year = new Date().getUTCFullYear();
  const dbRollups = await prisma.dailyScanRollup.findMany({
    where: {
      workspaceId,
      lagosDate: { gte: `${year}-01-01`, lte: `${year}-12-31` },
    },
    orderBy: { lagosDate: 'asc' },
    take: 500,
  });

  const mapped: DailyScanRollup[] = dbRollups.map((r) => ({
    date: r.lagosDate,
    scans: r.totalScans,
    uniqueVisitors: r.uniqueVisitors,
    topLinkLabel: r.sourceTitle || undefined,
  }));
  const story = composeWrappedStory(String(year), mapped);

  return {
    agentId: 'wrapped_writer',
    title: `Wrapped Writer Preview (${year})`,
    summary:
      story.totalScans > 0
        ? `Generated ${story.slides.length} story slide(s) from ${story.totalScans} scans${story.archetype ? ` — Archetype: ${story.archetype.title}` : ''}.`
        : `No ${year} scan rollups yet — publish a live QR link to unlock your personal Wrapped recap.`,
    actions: [
      {
        actionId: 'ww_preview',
        type: 'wrapped_editorial_note',
        toolName: 'analytics.query',
        targetResource: `wrapped:${year}`,
        summary: story.archetype
          ? `Lead headline recommendation: "${story.archetype.title}" — ${story.archetype.tagline}`
          : 'Create and share a live QR code to populate your personal Wrapped story slides.',
      },
    ],
    evidence: [{ label: 'Open Your Wrapped Story', href: '/wrapped/me' }],
  };
}
