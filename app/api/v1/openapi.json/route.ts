import { NextRequest, NextResponse } from 'next/server';
import { APP_URL } from '@/lib/config';
import { generateOpenApiSpec } from '@/lib/api/v1/openapi';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

export const GET = withProblemHandler('v1/openapi.json GET', async (req: NextRequest) => {
  const params = req.nextUrl.searchParams;
  const wantsRaw = params.get('raw') === '1' || params.get('download') === '1';
  const accept = req.headers.get('accept') || '';

  // Route interactive browser navigations to the visual OpenAPI Explorer while
  // keeping fetch/curl/SDK/Swagger/Postman callers and ?raw=1 on pure JSON.
  if (!wantsRaw && accept.includes('text/html') && !accept.includes('application/json')) {
    return NextResponse.redirect(new URL('/docs/spec', req.url), {
      status: 307,
      headers: { Vary: 'Accept' },
    });
  }

  const spec = generateOpenApiSpec(APP_URL);
  const body = JSON.stringify(spec, null, 2);

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      'Vary': 'Accept',
      'Access-Control-Allow-Origin': '*',
      ...(params.get('download') === '1'
        ? { 'Content-Disposition': 'attachment; filename="dynamicqr-openapi.json"' }
        : {}),
    },
  });
});
