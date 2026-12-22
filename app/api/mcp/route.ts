// app/api/mcp/route.ts — Remote HTTP JSON-RPC 2.0 MCP server (Workstream W)
import { NextRequest, NextResponse } from 'next/server';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { evaluateQrScannability } from '@/lib/qr/scannability';
import { LOOKS_CATALOG } from '@/lib/looks/catalog';

export const dynamic = 'force-dynamic';

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const MCP_TOOLS = [
  {
    name: 'validate_url',
    description: 'Validate and normalize a destination URL for DynamicQR links.',
    inputSchema: {
      type: 'object',
      required: ['url'],
      properties: { url: { type: 'string' } },
    },
  },
  {
    name: 'evaluate_qr_scannability',
    description: 'Compute contrast ratio and scannability score for a QR style.',
    inputSchema: {
      type: 'object',
      required: ['fgHex', 'bgHex', 'quietZoneModules', 'logoCoveragePct', 'errorCorrection'],
      properties: {
        fgHex: { type: 'string' },
        bgHex: { type: 'string' },
        quietZoneModules: { type: 'number' },
        logoCoveragePct: { type: 'number' },
        errorCorrection: { type: 'string', enum: ['L', 'M', 'Q', 'H'] },
      },
    },
  },
  {
    name: 'list_looks',
    description: 'List all publish-time Looks available for storefronts and vCards.',
    inputSchema: {
      type: 'object',
      properties: { target: { type: 'string', enum: ['storefront', 'vcard'] } },
    },
  },
];

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as JsonRpcRequest | null;
  const id = body?.id ?? null;

  if (!body || body.jsonrpc !== '2.0' || !body.method) {
    return NextResponse.json(
      { jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' } },
      { status: 400 }
    );
  }

  if (body.method === 'initialize') {
    return NextResponse.json({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        serverInfo: { name: 'dynamicqr-mcp', version: '1.0.0' },
        capabilities: { tools: {} },
      },
    });
  }

  if (body.method === 'tools/list') {
    return NextResponse.json({
      jsonrpc: '2.0',
      id,
      result: { tools: MCP_TOOLS },
    });
  }

  if (body.method === 'tools/call') {
    const name = String(body.params?.name || '');
    const args = (body.params?.arguments as Record<string, unknown>) || {};

    if (name === 'validate_url') {
      const result = validateDestinationUrl(String(args.url || ''));
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(result) }] },
      });
    }

    if (name === 'evaluate_qr_scannability') {
      const result = evaluateQrScannability({
        fgHex: String(args.fgHex || '#11140F'),
        bgHex: String(args.bgHex || '#FFFFFF'),
        quietZoneModules: Number(args.quietZoneModules ?? 4),
        logoCoveragePct: Number(args.logoCoveragePct ?? 0),
        errorCorrection: (['L', 'M', 'Q', 'H'].includes(String(args.errorCorrection))
          ? String(args.errorCorrection)
          : 'M') as 'L' | 'M' | 'Q' | 'H',
      });
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(result) }] },
      });
    }

    if (name === 'list_looks') {
      const target = args.target === 'storefront' || args.target === 'vcard' ? args.target : null;
      const items = target ? LOOKS_CATALOG.filter((l) => l.target === target) : LOOKS_CATALOG;
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(items) }] },
      });
    }

    return NextResponse.json(
      { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown tool: ${name}` } },
      { status: 400 }
    );
  }

  return NextResponse.json(
    { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${body.method}` } },
    { status: 404 }
  );
}
