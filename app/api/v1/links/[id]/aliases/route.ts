import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { validateCustomBackHalf } from '@/lib/short-url';
import { checkEntitlement } from '@/lib/entitlements';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET / POST /api/v1/links/[id]/aliases (Appendix E4)
 */
export const GET = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id]/aliases GET',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const link = await prisma.qrLink.findFirst({
    where: { id, userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
    include: { aliases: { orderBy: { createdAt: 'desc' } } },
  });
  if (!link) {
    return problemResponse({ code: 'not_found', title: 'Link not found', status: 404, detail: `Link "${id}" not found.` });
  }

  return NextResponse.json({
    data: link.aliases.map((a) => ({
      id: a.id,
      code: a.code,
      created_at: a.createdAt.toISOString(),
    })),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});

export const POST = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id]/aliases POST',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'links:write');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const link = await prisma.qrLink.findFirst({
    where: { id, userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
  });
  if (!link) {
    return problemResponse({ code: 'not_found', title: 'Link not found', status: 404, detail: `Link "${id}" not found.` });
  }

  const customCheck = checkEntitlement({ tier: auth.actor.tier }, 'custom_back_half', 1);
  if (!customCheck.allowed) {
    return problemResponse({
      code: 'entitlement_required',
      title: 'Custom aliases require an upgraded plan',
      status: 403,
      detail: customCheck.reason ?? 'Upgrade to create custom link aliases.',
    });
  }

  const aliasCount = await prisma.linkAlias.count({ where: { qrLinkId: link.id } });
  const countCheck = checkEntitlement({ tier: auth.actor.tier }, 'aliases_per_link', aliasCount + 1);
  if (!countCheck.allowed) {
    return problemResponse({
      code: 'limit_reached',
      title: 'Alias limit reached for this link',
      status: 402,
      detail: countCheck.reason ?? 'Maximum aliases reached for this link.',
    });
  }

  const body = (await req.json().catch(() => ({}))) as { code?: string };
  const check = validateCustomBackHalf(String(body.code || '').trim());
  if (!check.ok) {
    return problemResponse({ code: 'slug_unavailable', title: 'Invalid alias', status: 400, detail: check.message });
  }

  const fold = check.code.toLowerCase();
  const [aliasClash, linkClash] = await Promise.all([
    prisma.linkAlias.findUnique({ where: { slugFold: fold }, select: { id: true } }),
    prisma.qrLink.findFirst({ where: { slugFold: fold }, select: { id: true } }),
  ]);
  if (aliasClash || linkClash) {
    return problemResponse({
      code: 'slug_unavailable',
      title: 'Alias already exists',
      status: 409,
      detail: `Alias "${check.code}" is already taken.`,
    });
  }

  let alias;
  try {
    alias = await prisma.linkAlias.create({
      data: {
        qrLinkId: link.id,
        code: check.code,
        slugFold: check.code.toLowerCase(),
        createdById: auth.actor.userId,
      },
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return problemResponse({
        code: 'slug_unavailable',
        title: 'Alias already exists',
        status: 409,
        detail: `Alias "${check.code}" is already taken.`,
      });
    }
    throw err;
  }

  return NextResponse.json(
    {
      data: { id: alias.id, code: alias.code, created_at: alias.createdAt.toISOString() },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    },
    { status: 201 }
  );
});
