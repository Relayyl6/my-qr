import { NextResponse } from 'next/server';
import { APP_URL } from '@/lib/config';
import { generateOpenApiSpec } from '@/lib/api/v1/openapi';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(generateOpenApiSpec(APP_URL), {
    headers: {
      'Cache-Control': 'public, max-age=300',
    },
  });
}
