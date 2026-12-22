import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { validateCustomBackHalf } from '@/lib/short-url';

export const dynamic = 'force-dynamic';

/**
 * GET / POST /api/v1/links/[id]/aliases (Appendix E4)
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
    where: { id, userId: auth.actor.userId, environment: auth.actor.environment, isArchived: false },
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
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
    where: { id, userId: auth.actor.userId, environment: auth.actor.environment, isArchived: false },
  });
  if (!link) {
    return problemResponse({ code: 'not_found', title: 'Link not found', status: 404, detail: `Link "${id}" not found.` });
  }

  const body = (await req.json().catch(() => ({}))) as { code?: string };
  const check = validateCustomBackHalf(String(body.code || '').trim());
  if (!check.ok) {
    return problemResponse({ code: 'slug_unavailable', title: 'Invalid alias', status: 400, detail: check.message });
  }

  const clash = await prisma.linkAlias.findUnique({ where: { slugFold: check.code.toLowerCase() } });
  if (clash) {
    return problemResponse({ code: 'slug_unavailable', title: 'Alias already exists', status: 409, detail: `Alias "${check.code}" is already taken.` });
  }

  const alias = await prisma.linkAlias.create({
    data: {
      qrLinkId: link.id,
      code: check.code,
      slugFold: check.code.toLowerCase(),
      createdById: auth.actor.userId,
    },
  });

  return NextResponse.json(
    {
      data: { id: alias.id, code: alias.code, created_at: alias.createdAt.toISOString() },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    },
    { status: 201 }
  );
}
