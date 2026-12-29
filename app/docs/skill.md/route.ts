import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getAppUrl } from '@/lib/config';

export const dynamic = 'force-dynamic';

/**
 * Public agent skill file (SKILL.md) for Antigravity, Claude Code, Cursor, and other MCP agents.
 * Supports `?download=1` for attachment download.
 */
export async function GET(req: NextRequest) {
  const skillPath = path.join(process.cwd(), 'skills', 'dynamicqr', 'SKILL.md');
  let markdown: string;
  try {
    markdown = await fs.readFile(skillPath, 'utf8');
  } catch {
    return new NextResponse('SKILL.md not found', { status: 404 });
  }

  const origin = getAppUrl(req);
  if (origin && origin !== 'https://my-qr-sandy.vercel.app') {
    markdown = markdown.replaceAll('https://my-qr-sandy.vercel.app', origin);
  }

  const download = req.nextUrl.searchParams.get('download') === '1';
  return new NextResponse(markdown, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      ...(download ? { 'Content-Disposition': 'attachment; filename="SKILL.md"' } : {}),
    },
  });
}
