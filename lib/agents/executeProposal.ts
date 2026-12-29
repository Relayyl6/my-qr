// lib/agents/executeProposal.ts — Real, allowlisted, RBAC-gated, reversible execution runner for all 8 AI Agents
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { can, type WorkspaceRole } from '@/lib/rbac/can';
import { checkEntitlement, type ActorTier } from '@/lib/entitlements';
import crypto from 'node:crypto';

export interface ProposalActionRecord {
  actionId?: string;
  id?: string;
  type?: string;
  tool?: string;
  toolName?: string;
  targetId?: string;
  resourceId?: string;
  targetResource?: string;
  targetHref?: string;
  summary?: string;
  after?: Record<string, unknown>;
  params?: Record<string, unknown>;
  beforeSnapshot?: Record<string, unknown> | null;
  executionStatus?: 'applied' | 'skipped' | 'undone';
  executionNote?: string;
}

export function getProposalActionId(a: ProposalActionRecord): string {
  return String(a.actionId || a.id || '');
}

export function getProposalActionType(a: ProposalActionRecord): string {
  return String(a.type || a.tool || a.toolName || '').trim().toLowerCase();
}

function getTargetId(a: ProposalActionRecord): string {
  return String(
    a.targetId || a.resourceId || a.targetResource || a.params?.linkId || a.after?.linkId || ''
  ).trim();
}

export function getRequiredPermissionForAction(
  kind: string
): 'links:write' | 'links:delete' | 'pages:write' | 'domains:manage' | 'members:manage' | null {
  if (kind === 'archive_link' || kind === 'dismiss_failed_import_job') return 'links:delete';
  if (kind === 'update_workspace_instructions') return 'members:manage';
  if (kind === 'create_page_draft' || kind === 'update_page_meta') return 'pages:write';
  if (kind === 'mark_domain_verified_hint') return 'domains:manage';
  if (
    [
      'update_link_destination',
      'update_link_label',
      'pause_link',
      'resume_link',
      'restore_link',
      'create_routing_rule',
      'create_email_campaign_draft',
      'save_wrapped_draft',
    ].includes(kind)
  ) {
    return 'links:write';
  }
  return null;
}

function sanitizeHrefSlug(base: string): string {
  const cleaned = base
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 36);
  const suffix = crypto.randomBytes(2).toString('hex');
  return `${cleaned || 'draft-page'}-${suffix}`;
}

/**
 * Executes selected proposal actions against the workspace owner's live Postgres data
 * with per-action RBAC & plan entitlements, saving exact `beforeSnapshot` state so
 * `rollbackProposalActions()` cleanly reverts or deletes created drafts without clobbering unrelated edits.
 */
export async function executeProposalActions(params: {
  workspaceId: string;
  workspaceOwnerId: string;
  actorRole: WorkspaceRole;
  ownerTier: ActorTier;
  actorScopes?: string[];
  actions: ProposalActionRecord[];
  selectedIds: Set<string>;
}): Promise<{
  updatedActions: ProposalActionRecord[];
  executedCount: number;
  skippedCount: number;
}> {
  const { workspaceId, workspaceOwnerId, actorRole, ownerTier, actorScopes, actions, selectedIds } = params;
  const updatedActions: ProposalActionRecord[] = [];
  let executedCount = 0;
  let skippedCount = 0;

  const hasScope = (perm: string): boolean => {
    if (!actorScopes || actorScopes.includes('*')) return true;
    return actorScopes.includes(perm);
  };

  for (const raw of actions) {
    const aid = getProposalActionId(raw);
    if (!selectedIds.has(aid)) {
      updatedActions.push({ ...raw });
      continue;
    }

    const kind = getProposalActionType(raw);
    const reqPerm = getRequiredPermissionForAction(kind);
    if (reqPerm && (!can({ userId: '', workspaceId, role: actorRole }, reqPerm) || !hasScope(reqPerm))) {
      skippedCount += 1;
      updatedActions.push({
        ...raw,
        executionStatus: 'skipped',
        executionNote: `Requires workspace permission "${reqPerm}".`,
      });
      continue;
    }

    const targetId = getTargetId(raw);
    const payload = (raw.after || raw.params || {}) as Record<string, unknown>;

    // 1. Live QrLink mutations (Link Doctor + Campaign Analyst quick-fixes)
    if (
      targetId &&
      ['update_link_destination', 'update_link_label', 'pause_link', 'resume_link', 'archive_link', 'restore_link'].includes(kind)
    ) {
      const link = await prisma.qrLink.findFirst({
        where: { id: targetId, userId: workspaceOwnerId, environment: 'live' },
        select: { id: true, destinationUrl: true, label: true, published: true, isArchived: true },
      });
      if (!link) {
        skippedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Target link not found in workspace.' });
        continue;
      }

      const beforeSnapshot: Record<string, unknown> = {};
      const updateData: Prisma.QrLinkUpdateInput = { version: { increment: 1 } };

      if (kind === 'update_link_destination') {
        const nextUrl = String(payload.destinationUrl || payload.destination || payload.url || '');
        const check = validateDestinationUrl(nextUrl);
        if (!check.ok) {
          skippedCount += 1;
          updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: `Invalid URL: ${check.message}` });
          continue;
        }
        beforeSnapshot.destinationUrl = link.destinationUrl;
        updateData.destinationUrl = check.url;
      } else if (kind === 'update_link_label') {
        const nextLabel = String(payload.label || payload.title || '').trim().slice(0, 80);
        if (!nextLabel) {
          skippedCount += 1;
          updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Empty label skipped.' });
          continue;
        }
        beforeSnapshot.label = link.label;
        updateData.label = nextLabel;
      } else if (kind === 'pause_link') {
        beforeSnapshot.published = link.published;
        updateData.published = false;
      } else if (kind === 'resume_link') {
        beforeSnapshot.published = link.published;
        updateData.published = true;
      } else if (kind === 'archive_link') {
        beforeSnapshot.isArchived = link.isArchived;
        beforeSnapshot.published = link.published;
        updateData.isArchived = true;
        updateData.published = false;
      } else if (kind === 'restore_link') {
        beforeSnapshot.isArchived = link.isArchived;
        updateData.isArchived = false;
      }

      await prisma.qrLink.update({ where: { id: link.id }, data: updateData });
      executedCount += 1;
      updatedActions.push({
        ...raw,
        targetHref: `/links/${link.id}`,
        beforeSnapshot,
        executionStatus: 'applied',
        executionNote: 'Updated live QR link cleanly. Undo restores the previous value.',
      });
      continue;
    }

    // 2. Routing Designer: create a real RoutingRule row on an owned QrLink
    if (kind === 'create_routing_rule' && targetId) {
      const link = await prisma.qrLink.findFirst({
        where: { id: targetId, userId: workspaceOwnerId, environment: 'live' },
        select: { id: true, shortCode: true, destinationUrl: true },
      });
      if (!link) {
        skippedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Target link not found.' });
        continue;
      }

      const rawDest = String(payload.destination || link.destinationUrl);
      const check = validateDestinationUrl(rawDest);
      if (!check.ok) {
        skippedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: `Invalid rule destination: ${check.message}` });
        continue;
      }

      const conditions =
        Array.isArray(payload.conditions) || (payload.conditions && typeof payload.conditions === 'object')
          ? (payload.conditions as Prisma.InputJsonValue)
          : ([{ type: 'device', value: 'ios' }] as Prisma.InputJsonValue);

      const priority = typeof payload.priority === 'number' ? Math.max(0, Math.min(100, Math.floor(payload.priority))) : 10;
      const label = String(payload.label || 'Smart Mobile Route').slice(0, 80);

      const rule = await prisma.routingRule.create({
        data: {
          qrLinkId: link.id,
          priority,
          conditions,
          destination: check.url,
          label,
        },
      });

      executedCount += 1;
      updatedActions.push({
        ...raw,
        targetHref: `/links/${link.id}`,
        beforeSnapshot: { createdRuleId: rule.id },
        executionStatus: 'applied',
        executionNote: `Created live routing rule "${label}" on /${link.shortCode}. Undo deletes this rule.`,
      });
      continue;
    }

    // 3. Email Composer: create a real CustomerMailCampaign draft (never sends automatically!)
    if (kind === 'create_email_campaign_draft') {
      const listId = String(payload.listId || targetId || '').trim();
      const list = listId
        ? await prisma.customerMailList.findFirst({
            where: { id: listId, userId: workspaceOwnerId },
            include: { _count: { select: { contacts: true } } },
          })
        : await prisma.customerMailList.findFirst({
            where: { userId: workspaceOwnerId },
            include: { _count: { select: { contacts: true } } },
          });

      if (!list) {
        skippedCount += 1;
        updatedActions.push({
          ...raw,
          targetHref: '/#workspace?section=mailing',
          executionStatus: 'skipped',
          executionNote: 'No mailing list found yet. Create a list first.',
        });
        continue;
      }

      const subject = String(payload.subject || 'Quick update from our team').trim().slice(0, 140);
      const bodyHtml = String(
        payload.bodyHtml ||
          '<p>Hi there,</p><p>Thanks for connecting with us via QR code. Here is our latest update.</p>'
      );

      const campaign = await prisma.customerMailCampaign.create({
        data: {
          userId: workspaceOwnerId,
          listId: list.id,
          subject,
          bodyHtml,
          status: 'draft',
          recipientCount: list._count?.contacts || 0,
        },
      });

      executedCount += 1;
      updatedActions.push({
        ...raw,
        targetHref: '/#workspace?section=mailing',
        beforeSnapshot: { createdCampaignId: campaign.id },
        executionStatus: 'applied',
        executionNote: `Saved draft campaign "${subject}" to "${list.name}" (${list._count?.contacts || 0} contacts). Open Mailing Lists to edit & send.`,
      });
      continue;
    }

    // 4. Page Builder: create a real unpublished draft Page OR polish existing draft title
    if (kind === 'create_page_draft') {
      const title = String(payload.title || 'New Brand Hub').trim().slice(0, 90);
      const baseSlug = sanitizeHrefSlug(String(payload.slug || title));
      const lookId = String(payload.lookId || 'look_signature');
      const doc = (payload.doc && typeof payload.doc === 'object'
        ? payload.doc
        : {
            version: 2,
            headline: title,
            subtitle: 'Scan-ready hub drafted by DynamicQR Page Builder.',
            blocks: [],
          }) as Prisma.InputJsonValue;

      const created = await prisma.page.create({
        data: {
          workspaceId,
          createdById: workspaceOwnerId,
          kind: 'link_in_bio',
          title,
          slug: baseSlug,
          slugFold: baseSlug.toLowerCase(),
          publicationState: 'draft',
          lookId,
          doc,
        },
      });

      executedCount += 1;
      updatedActions.push({
        ...raw,
        targetHref: `/builder/${created.id}`,
        beforeSnapshot: { createdPageId: created.id },
        executionStatus: 'applied',
        executionNote: `Created draft page "${title}" (/p/${created.slug}). Open Builder to customize & publish.`,
      });
      continue;
    }

    if (kind === 'update_page_meta' && targetId) {
      const page = await prisma.page.findFirst({
        where: { id: targetId, workspaceId },
        select: { id: true, title: true, slug: true },
      });
      if (!page) {
        skippedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Draft page not found.' });
        continue;
      }
      const nextTitle = String(payload.title || '').trim().slice(0, 90);
      if (!nextTitle) {
        skippedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Missing page title.' });
        continue;
      }
      await prisma.page.update({
        where: { id: page.id },
        data: { title: nextTitle, docVersion: { increment: 1 } },
      });
      executedCount += 1;
      updatedActions.push({
        ...raw,
        targetHref: `/builder/${page.id}`,
        beforeSnapshot: { pageId: page.id, title: page.title },
        executionStatus: 'applied',
        executionNote: `Updated page title to "${nextTitle}". Undo restores "${page.title}".`,
      });
      continue;
    }

    // 5. Wrapped Writer: persist a real draft WrappedDocument snapshot
    if (kind === 'save_wrapped_draft') {
      const periodKey = String(payload.periodKey || new Date().getUTCFullYear());
      const periodLabel = String(payload.periodLabel || `${periodKey} Recap`);
      const totalScans = Number(payload.totalScans || 0);
      const uniqueVisitors = Number(payload.uniqueVisitors || 0);
      const archetypeKey = typeof payload.archetypeKey === 'string' ? payload.archetypeKey : null;
      const slidesJson = (payload.slidesJson || []) as Prisma.InputJsonValue;
      const metricsSnapshotJson = (payload.metricsSnapshotJson || {}) as Prisma.InputJsonValue;
      const sourceRollupHash = String(payload.sourceRollupHash || crypto.randomBytes(8).toString('hex'));

      const latest = await prisma.wrappedDocument.findFirst({
        where: { scope: 'workspace', workspaceId, periodKey },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      const nextVersion = (latest?.version || 0) + 1;
      const slug = `ws-${workspaceId.slice(-6)}-${periodKey}-v${nextVersion}-${crypto.randomBytes(2).toString('hex')}`;

      const doc = await prisma.wrappedDocument.create({
        data: {
          scope: 'workspace',
          workspaceId,
          periodKey,
          periodLabel,
          periodStartLagos: `${periodKey}-01-01`,
          periodEndLagos: `${periodKey}-12-31`,
          version: nextVersion,
          slug,
          status: 'draft',
          totalScans,
          uniqueVisitors,
          archetypeKey,
          slidesJson,
          metricsSnapshotJson,
          sourceRollupHash,
          createdById: workspaceOwnerId,
        },
      });

      executedCount += 1;
      updatedActions.push({
        ...raw,
        targetHref: '/wrapped/me',
        beforeSnapshot: { createdWrappedId: doc.id },
        executionStatus: 'applied',
        executionNote: `Saved Wrapped draft v${nextVersion} (${totalScans.toLocaleString()} scans). Preview at /wrapped/me.`,
      });
      continue;
    }

    // 6. Import Mapper: mark a stale/failed ImportJob archived/dismissed
    if (kind === 'dismiss_failed_import_job' && targetId) {
      const job = await prisma.importJob.findFirst({
        where: { id: targetId, workspaceId },
        select: { id: true, status: true },
      });
      if (!job) {
        skippedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Import job not found.' });
        continue;
      }
      if (!['failed', 'validated'].includes(job.status)) {
        skippedCount += 1;
        updatedActions.push({
          ...raw,
          executionStatus: 'skipped',
          executionNote: `Cannot clear import job in "${job.status}" status.`,
        });
        continue;
      }
      await prisma.importJob.update({
        where: { id: job.id },
        data: { status: 'reverted' },
      });
      executedCount += 1;
      updatedActions.push({
        ...raw,
        targetHref: '/settings?tab=imports',
        beforeSnapshot: { importJobId: job.id, status: job.status },
        executionStatus: 'applied',
        executionNote: `Marked failed import job as cleared. Undo restores status "${job.status}".`,
      });
      continue;
    }

    // 7. Workspace AI instructions (Ultra)
    if (kind === 'update_workspace_instructions') {
      if (!checkEntitlement({ tier: ownerTier }, 'agents_workspace_instructions', 1).allowed) {
        skippedCount += 1;
        updatedActions.push({
          ...raw,
          executionStatus: 'skipped',
          executionNote: 'Workspace AI instructions require Ultra.',
        });
        continue;
      }
      if (typeof payload.agentInstructions !== 'string') {
        skippedCount += 1;
        updatedActions.push({
          ...raw,
          executionStatus: 'skipped',
          executionNote: 'Missing agentInstructions string payload.',
        });
        continue;
      }
      const ws = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { id: true, agentInstructions: true },
      });
      if (!ws) {
        skippedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Workspace not found.' });
        continue;
      }
      const nextText = payload.agentInstructions.trim().slice(0, 2000) || null;
      await prisma.workspace.update({
        where: { id: ws.id },
        data: { agentInstructions: nextText },
      });
      executedCount += 1;
      updatedActions.push({
        ...raw,
        beforeSnapshot: { agentInstructions: ws.agentInstructions },
        executionStatus: 'applied',
        executionNote: 'Updated workspace instructions.',
      });
      continue;
    }

    // Read-only diagnostic / report findings (live DNS checks, telemetry snapshot)
    skippedCount += 1;
    updatedActions.push({
      ...raw,
      executionStatus: 'skipped',
      executionNote: raw.executionNote || 'Live diagnostic recorded in proposal history.',
    });
  }

  return { updatedActions, executedCount, skippedCount };
}

/**
 * Restores ONLY the fields/rows mutated by each previously applied action, enforcing per-action RBAC.
 */
export async function rollbackProposalActions(params: {
  workspaceId: string;
  workspaceOwnerId: string;
  actorRole: WorkspaceRole;
  actions: ProposalActionRecord[];
}): Promise<{ updatedActions: ProposalActionRecord[]; revertedCount: number }> {
  const { workspaceId, workspaceOwnerId, actorRole, actions } = params;
  const updatedActions: ProposalActionRecord[] = [];
  let revertedCount = 0;

  for (const raw of actions) {
    if (raw.executionStatus !== 'applied' || !raw.beforeSnapshot) {
      updatedActions.push({ ...raw });
      continue;
    }

    const kind = getProposalActionType(raw);
    const reqPerm = getRequiredPermissionForAction(kind);
    if (reqPerm && !can({ userId: '', workspaceId, role: actorRole }, reqPerm)) {
      updatedActions.push({
        ...raw,
        executionNote: `Skipped rollback: requires "${reqPerm}".`,
      });
      continue;
    }

    const targetId = getTargetId(raw);
    const snap = raw.beforeSnapshot;

    if (
      targetId &&
      ['update_link_destination', 'update_link_label', 'pause_link', 'resume_link', 'archive_link', 'restore_link'].includes(kind)
    ) {
      const restoreData: Record<string, unknown> = { version: { increment: 1 } };
      if ('destinationUrl' in snap && typeof snap.destinationUrl === 'string') {
        restoreData.destinationUrl = snap.destinationUrl;
      }
      if ('label' in snap) {
        restoreData.label = (snap.label as string | null) ?? null;
      }
      if ('published' in snap && typeof snap.published === 'boolean') {
        restoreData.published = snap.published;
      }
      if ('isArchived' in snap && typeof snap.isArchived === 'boolean') {
        restoreData.isArchived = snap.isArchived;
      }
      const upd = await prisma.qrLink.updateMany({
        where: { id: targetId, userId: workspaceOwnerId, environment: 'live' },
        data: restoreData,
      });
      if (upd.count > 0) {
        revertedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'undone', executionNote: 'Reverted link to prior snapshot.' });
      } else {
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Target link no longer exists.' });
      }
      continue;
    }

    if (kind === 'create_routing_rule' && typeof snap.createdRuleId === 'string') {
      const del = await prisma.routingRule.deleteMany({
        where: { id: snap.createdRuleId, qrLink: { userId: workspaceOwnerId } },
      });
      if (del.count > 0) {
        revertedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'undone', executionNote: 'Deleted created routing rule.' });
      } else {
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Routing rule already removed.' });
      }
      continue;
    }

    if (kind === 'create_email_campaign_draft' && typeof snap.createdCampaignId === 'string') {
      const del = await prisma.customerMailCampaign.deleteMany({
        where: { id: snap.createdCampaignId, userId: workspaceOwnerId, status: 'draft' },
      });
      if (del.count > 0) {
        revertedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'undone', executionNote: 'Deleted draft email campaign.' });
      } else {
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Campaign was already sent or removed.' });
      }
      continue;
    }

    if (kind === 'create_page_draft' && typeof snap.createdPageId === 'string') {
      const del = await prisma.page.deleteMany({
        where: { id: snap.createdPageId, workspaceId, publicationState: 'draft' },
      });
      if (del.count > 0) {
        revertedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'undone', executionNote: 'Deleted draft page.' });
      } else {
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Page was already published or removed.' });
      }
      continue;
    }

    if (kind === 'update_page_meta' && typeof snap.pageId === 'string' && typeof snap.title === 'string') {
      const upd = await prisma.page.updateMany({
        where: { id: snap.pageId, workspaceId },
        data: { title: snap.title },
      });
      if (upd.count > 0) {
        revertedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'undone', executionNote: 'Restored prior page title.' });
      } else {
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Target page no longer exists.' });
      }
      continue;
    }

    if (kind === 'save_wrapped_draft' && typeof snap.createdWrappedId === 'string') {
      const del = await prisma.wrappedDocument.deleteMany({
        where: { id: snap.createdWrappedId, workspaceId, status: 'draft' },
      });
      if (del.count > 0) {
        revertedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'undone', executionNote: 'Removed draft Wrapped snapshot.' });
      } else {
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Wrapped snapshot already published or removed.' });
      }
      continue;
    }

    if (kind === 'dismiss_failed_import_job' && typeof snap.importJobId === 'string' && typeof snap.status === 'string') {
      const upd = await prisma.importJob.updateMany({
        where: { id: snap.importJobId, workspaceId },
        data: { status: snap.status },
      });
      if (upd.count > 0) {
        revertedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'undone', executionNote: 'Restored import job status.' });
      } else {
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Import job no longer exists.' });
      }
      continue;
    }

    if (kind === 'update_workspace_instructions') {
      await prisma.workspace.update({
        where: { id: workspaceId },
        data: { agentInstructions: (snap.agentInstructions as string | null) ?? null },
      });
      revertedCount += 1;
      updatedActions.push({ ...raw, executionStatus: 'undone', executionNote: 'Restored prior instructions.' });
      continue;
    }

    updatedActions.push({ ...raw });
  }

  return { updatedActions, revertedCount };
}
