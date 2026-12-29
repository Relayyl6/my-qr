import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import { APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

const ALLOWED_REFS: Record<string, string> = {
  'mcp-setup.md': 'mcp-setup.md',
  'recipes.md': 'recipes.md',
  'skill-feedback.md': 'skill-feedback.md',
};

/**
 * Public agent skill file (SKILL.md) and reference guides for Antigravity, Claude Code, Cursor, and MCP agents.
 * Supports `?ref=mcp-setup.md|recipes.md|skill-feedback.md` and `?download=1`.
 */
export async function GET(req: NextRequest) {
  const refParam = (req.nextUrl.searchParams.get('ref') || '').trim();
  const base = APP_URL.replace(/\/+$/, '');

  let filePath: string;
  let filename: string;

  if (refParam) {
    const safeRef = ALLOWED_REFS[refParam];
    if (!safeRef) {
      return new NextResponse('Reference file not found', { status: 404 });
    }
    filePath = path.join(process.cwd(), 'skills', 'dynamicqr', 'references', safeRef);
    filename = safeRef;
  } else {
    filePath = path.join(process.cwd(), 'skills', 'dynamicqr', 'SKILL.md');
    filename = 'SKILL.md';
  }

  let markdown: string;
  try {
    markdown = await fs.readFile(filePath, 'utf8');
  } catch {
    return new NextResponse(`${filename} not found`, { status: 404 });
  }

  // Rewrite relative references/ links to live URLs so standalone downloads never have dead links
  if (!refParam) {
    markdown = markdown.replace(
      /\(references\/(mcp-setup\.md|recipes\.md|skill-feedback\.md)\)/g,
      (_, file: string) => `(${base}/docs/skill.md?ref=${file})`
    );
  }

  const download = req.nextUrl.searchParams.get('download') === '1';
  return new NextResponse(markdown, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
      ...(download ? { 'Content-Disposition': `attachment; filename="${filename}"` } : {}),
    },
  });
}
