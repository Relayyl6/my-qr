// app/api/v1/qr/presets/route.ts — Public catalog of QR studio presets, shapes, eye styles, and frames
import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { QR_FRAME_STYLES, QR_STUDIO_PRESETS } from '@/lib/qr/apiStyle';
import {
  QR_BODY_SHAPES,
  QR_EYE_BALL_SHAPES,
  QR_EYE_FRAME_SHAPES,
} from '@/lib/qr/qrShapeEngine';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/qr/presets (Public)
 * Lists all curated QR studio presets, body module shapes, eye frame/ball shapes,
 * branded CTA frame styles, and plan tier requirements.
 */
export async function GET() {
  return NextResponse.json(
    {
      data: {
        presets: QR_STUDIO_PRESETS,
        dot_shapes: QR_BODY_SHAPES,
        eye_frames: QR_EYE_FRAME_SHAPES,
        eye_balls: QR_EYE_BALL_SHAPES,
        frame_styles: QR_FRAME_STYLES,
        gradient_types: ['linear', 'radial'],
        formats: ['png', 'svg', 'pdf', 'json'],
        tier_rules: {
          colors_gradients_frames: 'free_or_higher',
          custom_shapes_and_logos: 'pro_or_higher',
        },
      },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    },
    {
      headers: {
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      },
    }
  );
}
