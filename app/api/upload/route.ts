import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { getCurrentUser } from '@/lib/auth';
import { uploadObjectToCloud } from '@/lib/storage';
import { validateUploadedImage } from '@/lib/upload/magicBytes';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';

export const dynamic = 'force-dynamic';

const EXT_BY_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const rawFolder = (formData.get('folder') as string) || 'images';
    const folder = rawFolder.replace(/[^a-zA-Z0-9_-]/g, '') || 'images';

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const check = validateUploadedImage(buffer);
    if (!check.valid || !check.detectedMime) {
      return NextResponse.json(
        { error: check.reason || 'Invalid image upload.' },
        { status: 400 }
      );
    }

    const ext = EXT_BY_MIME[check.detectedMime] || 'bin';
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const ws = await ensureActiveWorkspace(user.id).catch(() => null);

    const result = await uploadObjectToCloud({
      fileBuffer: buffer,
      fileName: safeName,
      contentType: check.detectedMime,
      folder,
    });

    if (ws) {
      await prisma.workspaceAsset
        .upsert({
          where: {
            workspaceId_sha256_folder: {
              workspaceId: ws.workspaceId,
              sha256,
              folder,
            },
          },
          create: {
            workspaceId: ws.workspaceId,
            userId: user.id,
            folder,
            sha256,
            key: result.key,
            publicUrl: result.url,
            mimeType: check.detectedMime,
            bytes: buffer.length,
            width: 0,
            height: 0,
          },
          update: {},
        })
        .catch(() => {});
    }

    return NextResponse.json({
      success: true,
      url: result.url,
      key: result.key,
      sha256,
      size: buffer.length,
      contentType: check.detectedMime,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to upload image to cloud storage';
    console.error('[Upload API Error]:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
