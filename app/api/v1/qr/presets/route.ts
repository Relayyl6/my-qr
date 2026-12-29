// app/api/v1/qr/presets/route.ts — Public catalog of QR studio presets, shapes, eyes, frames & print specs
import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import {
  PAPER_DIMENSIONS_MM,
  QR_DPI_PRESETS,
  QR_EXPORT_FORMATS,
  QR_FRAME_STYLES,
  QR_LOGO_CROPS,
  QR_PAPER_SIZES,
  QR_PRINT_LAYOUTS,
  QR_STUDIO_PRESETS,
} from '@/lib/qr/apiStyle';
import {
  QR_BODY_SHAPES,
  QR_EYE_BALL_SHAPES,
  QR_EYE_FRAME_SHAPES,
} from '@/lib/qr/qrShapeEngine';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/qr/presets (Public)
 * Lists all curated QR studio presets, body module shapes, eye frame/ball shapes,
 * branded CTA frame styles, logo crops, physical paper sizes, print layouts, DPI presets,
 * export formats, and tier rules.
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
        logo_crops: QR_LOGO_CROPS,
        gradient_types: ['linear', 'radial'],
        formats: QR_EXPORT_FORMATS,
        dpi_presets: QR_DPI_PRESETS,
        paper_sizes: QR_PAPER_SIZES.map((id) => ({ id, ...PAPER_DIMENSIONS_MM[id] })),
        print_layouts: QR_PRINT_LAYOUTS,
        tier_rules: {
          colors_gradients_borders_dpi: 'free_or_higher',
          custom_shapes_logos_frames_and_print_sheets: 'pro_or_higher',
          vector_svg_pdf_eps: 'plus_or_higher',
          bulk_styled_batch: 'ultra',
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
