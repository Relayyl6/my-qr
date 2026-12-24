import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

function escVcf(s: string): string {
  return s.replace(/[\r\n]/g, ' ').replace(/([,;\\])/g, '\\$1').trim();
}

/**
 * GET /api/v1/pages/[id]/vcf (Appendix E7 — vCard 3.0 download)
 */
export const GET = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/pages/[id]/vcf GET',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'pages:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  if (auth.actor.environment === 'sandbox') {
    return problemResponse({
      code: 'sandbox_restricted',
      title: 'Sandbox keys cannot download live vCard contact data',
      status: 403,
      detail: 'Use a live API key or session cookie to download live contact vCards.',
    });
  }

  const { id } = await params;
  const page = await prisma.page.findFirst({
    where: { id, workspaceId: auth.actor.workspaceId },
  });
  if (!page) {
    return problemResponse({ code: 'not_found', title: 'Page not found', status: 404, detail: `Page "${id}" not found.` });
  }

  const doc = ((page.publishedDoc || page.doc) as Record<string, unknown>) || {};
  const fn = escVcf(typeof doc.fullName === 'string' ? doc.fullName : page.title);
  const email = typeof doc.email === 'string' ? escVcf(doc.email) : '';
  const phone = typeof doc.phone === 'string' ? escVcf(doc.phone) : '';
  const org = typeof doc.company === 'string' ? escVcf(doc.company) : '';

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${fn}`,
    org ? `ORG:${org}` : '',
    phone ? `TEL;TYPE=CELL:${phone}` : '',
    email ? `EMAIL:${email}` : '',
    'END:VCARD',
  ].filter(Boolean);

  const safeFilename = page.slug.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64) || 'contact';
  return new NextResponse(lines.join('\r\n') + '\r\n', {
    status: 200,
    headers: {
      'Content-Type': 'text/vcard; charset=utf-8',
      'Content-Disposition': `attachment; filename="${safeFilename}.vcf"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
});
