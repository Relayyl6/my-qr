import { NextResponse } from 'next/server';
import { APP_URL } from '@/lib/config';
import { generateOpenApiSpec } from '@/lib/api/v1/openapi';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

export const GET = withProblemHandler('v1/openapi.json GET', async () => {
  return NextResponse.json(generateOpenApiSpec(APP_URL), {
    headers: {
      'Cache-Control': 'public, max-age=300',
    },
  });
});
