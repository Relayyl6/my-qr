import { NextRequest } from 'next/server';
import { GET as rootCodeGet } from '@/app/[code]/route';

export const dynamic = 'force-dynamic';

/**
 * Legacy `/q/{code}` short-link prefix (Workstream R2).
 * Rewrites internally through the canonical root resolver with zero extra redirect hop.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  return rootCodeGet(req, { params });
}
