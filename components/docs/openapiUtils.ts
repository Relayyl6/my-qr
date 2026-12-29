// components/docs/openapiUtils.ts — Helpers for $ref resolution, example generation, cURL & Postman v2.1 export

export function resolveSchemaRef(spec: any, schema: any, seen = new Set<string>(), depth = 0): any {
  if (!schema || depth > 10) return schema;
  if (schema.$ref && typeof schema.$ref === 'string') {
    const refName = schema.$ref.replace(/^#\/components\/schemas\//, '');
    if (seen.has(refName)) return schema;
    const resolved = spec?.components?.schemas?.[refName];
    if (resolved) {
      const nextSeen = new Set(seen);
      nextSeen.add(refName);
      const { $ref: _ignored, ...siblings } = schema;
      const merged =
        Object.keys(siblings).length > 0 && typeof resolved === 'object'
          ? { ...resolved, ...siblings }
          : resolved;
      return resolveSchemaRef(spec, merged, nextSeen, depth + 1);
    }
  }
  return schema;
}

export function getRefName(schema: any): string | null {
  if (schema?.$ref && typeof schema.$ref === 'string') {
    return schema.$ref.replace(/^#\/components\/schemas\//, '');
  }
  return null;
}

export function schemaIsType(schema: any, targetType: string): boolean {
  if (!schema) return false;
  if (schema.type === targetType) return true;
  if (Array.isArray(schema.type)) return schema.type.includes(targetType);
  return false;
}

export function formatSchemaType(schema: any): string {
  if (!schema) return 'any';
  const refName = getRefName(schema);
  if (refName) return refName;
  if (Array.isArray(schema.oneOf)) {
    return schema.oneOf.map((s: any) => formatSchemaType(s)).join(' | ');
  }
  if (Array.isArray(schema.anyOf)) {
    return schema.anyOf.map((s: any) => formatSchemaType(s)).join(' | ');
  }
  if (Array.isArray(schema.allOf)) {
    return schema.allOf.map((s: any) => formatSchemaType(s)).join(' & ');
  }
  const typeVal = Array.isArray(schema.type) ? schema.type.join(' | ') : schema.type;
  if (schemaIsType(schema, 'array') && schema.items) {
    const base = `array<${formatSchemaType(schema.items)}>`;
    return Array.isArray(schema.type) && schema.type.includes('null') ? `${base} | null` : base;
  }
  if (typeVal) {
    return schema.format ? `${typeVal} (${schema.format})` : typeVal;
  }
  if (schema.properties) return 'object';
  return 'any';
}

export function buildExampleFromSchema(spec: any, schema: any, seen = new Set<string>()): any {
  if (!schema) return null;
  if (schema.example !== undefined) return schema.example;

  if (schema.$ref && typeof schema.$ref === 'string') {
    const refName = schema.$ref.replace(/^#\/components\/schemas\//, '');
    if (seen.has(refName)) return `<${refName}>`;
    const resolved = spec?.components?.schemas?.[refName];
    if (!resolved) return null;
    const nextSeen = new Set(seen);
    nextSeen.add(refName);
    return buildExampleFromSchema(spec, resolved, nextSeen);
  }

  if (Array.isArray(schema.allOf)) {
    return schema.allOf.reduce((acc: any, part: any) => {
      const built = buildExampleFromSchema(spec, part, seen);
      return built && typeof built === 'object' && !Array.isArray(built)
        ? { ...acc, ...built }
        : acc;
    }, {});
  }

  if (schema.default !== undefined) return schema.default;

  const variants = Array.isArray(schema.oneOf)
    ? schema.oneOf
    : Array.isArray(schema.anyOf)
    ? schema.anyOf
    : null;
  if (variants && variants.length > 0) {
    const nonNull = variants.find((v: any) => v?.type !== 'null') || variants[0];
    return buildExampleFromSchema(spec, nonNull, seen);
  }

  if (Array.isArray(schema.enum) && schema.enum.length > 0) return schema.enum[0];

  const primaryType = Array.isArray(schema.type)
    ? schema.type.find((t: string) => t !== 'null') || 'null'
    : schema.type;

  if (primaryType === 'object' || schema.properties) {
    const out: Record<string, any> = {};
    for (const [k, prop] of Object.entries(schema.properties || {})) {
      out[k] = buildExampleFromSchema(spec, prop, seen);
    }
    if (Object.keys(out).length === 0 && schema.additionalProperties && typeof schema.additionalProperties === 'object') {
      out.example_key = buildExampleFromSchema(spec, schema.additionalProperties, seen);
    }
    return out;
  }
  if (primaryType === 'array') {
    const item = buildExampleFromSchema(spec, schema.items, seen);
    return item === null ? [] : [item];
  }
  if (primaryType === 'integer') return schema.minimum ?? 0;
  if (primaryType === 'number') return schema.minimum ?? 0;
  if (primaryType === 'boolean') return false;
  if (primaryType === 'null') return null;

  if (schema.format === 'uri') return 'https://example.com';
  if (schema.format === 'date-time') return '2026-04-12T12:00:00.000Z';
  if (schema.format === 'date') return '2026-04-12';
  return 'string';
}

export function getMediaExample(spec: any, mediaObj: any): any {
  if (!mediaObj) return undefined;
  if (mediaObj.example !== undefined) return mediaObj.example;
  if (mediaObj.examples && typeof mediaObj.examples === 'object') {
    const first = Object.values(mediaObj.examples)[0] as any;
    if (first?.value !== undefined) return first.value;
  }
  if (mediaObj.schema) {
    return buildExampleFromSchema(spec, mediaObj.schema);
  }
  return undefined;
}

export function isOperationPublic(spec: any, op: any): boolean {
  const sec = op?.security !== undefined ? op.security : spec?.security;
  return Array.isArray(sec) && sec.length === 0;
}

function escapeDoubleQuotedShell(val: string): string {
  return val.replace(/(["\\$`])/g, '\\$1');
}

export function buildCurlCommand(params: {
  spec: any;
  baseUrl: string;
  path: string;
  method: string;
  op: any;
  bearerToken?: string;
}): string {
  const { spec, baseUrl, path, method, op, bearerToken } = params;
  const resolvedPath = path.replace(/\{([^}]+)\}/g, (_, name) => {
    const p = (op?.parameters || []).find((x: any) => x.in === 'path' && x.name === name);
    const val = p?.schema?.example !== undefined ? String(p.schema.example) : `:${name}`;
    return val.startsWith(':') ? val : encodeURIComponent(val);
  });
  const queryParams = (op?.parameters || []).filter(
    (p: any) => p.in === 'query' && p.required
  );
  const qs = queryParams.length
    ? `?${queryParams
        .map((p: any) => `${encodeURIComponent(p.name)}=${encodeURIComponent(String(p?.schema?.example ?? p?.schema?.default ?? 'value'))}`)
        .join('&')}`
    : '';

  const safeUrl = escapeDoubleQuotedShell(`${baseUrl}${resolvedPath}${qs}`);
  const parts = [`curl -X ${method.toUpperCase()} "${safeUrl}"`];
  if (!isOperationPublic(spec, op)) {
    const token = bearerToken?.trim() || 'dqr_test_YOUR_API_KEY';
    parts.push(`  -H "Authorization: Bearer ${escapeDoubleQuotedShell(token)}"`);
  }

  const jsonBody = op?.requestBody?.content?.['application/json'];
  if (jsonBody && ['POST', 'PUT', 'PATCH'].includes(method.toUpperCase())) {
    const example = getMediaExample(spec, jsonBody);
    parts.push(`  -H "Content-Type: application/json"`);
    if (example !== undefined) {
      const payloadStr = JSON.stringify(example, null, 2).replace(/'/g, `'\\''`);
      parts.push(`  -d '${payloadStr}'`);
    }
  }

  return parts.join(' \\\n');
}

export function buildPostmanCollection(spec: any) {
  const rawBaseUrl = String(spec?.servers?.[0]?.url || 'https://my-qr-sandy.vercel.app/api/v1').replace(/\/+$/, '');
  let parsedBase: URL;
  try {
    parsedBase = new URL(rawBaseUrl);
  } catch {
    parsedBase = new URL('https://my-qr-sandy.vercel.app/api/v1');
  }
  const protocol = parsedBase.protocol.replace(/:$/, '');
  const basePathSegments = parsedBase.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  const hostValue = parsedBase.host;
  const tagMap = new Map<string, any[]>();

  for (const [rawPath, methodsObj] of Object.entries<any>(spec?.paths || {})) {
    for (const [rawMethod, op] of Object.entries<any>(methodsObj || {})) {
      const method = rawMethod.toUpperCase();
      if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(method)) continue;
      const tag = Array.isArray(op?.tags) && op.tags[0] ? String(op.tags[0]) : 'General';
      if (!tagMap.has(tag)) tagMap.set(tag, []);

      const pmPath = rawPath.replace(/\{([^}]+)\}/g, ':$1');
      const pathSegments = [...basePathSegments, ...pmPath.replace(/^\/+/, '').split('/').filter(Boolean)];
      const pathVars = (op?.parameters || [])
        .filter((p: any) => p.in === 'path')
        .map((p: any) => ({
          key: p.name,
          value: String(p?.schema?.example ?? ''),
          description: p.description || '',
        }));
      const queryVars = (op?.parameters || [])
        .filter((p: any) => p.in === 'query')
        .map((p: any) => ({
          key: p.name,
          value: String(p?.schema?.example ?? p?.schema?.default ?? ''),
          description: p.description || '',
          disabled: !p.required,
        }));
      const activeQueryStr = queryVars
        .filter((q: any) => !q.disabled)
        .map((q: any) => `${encodeURIComponent(q.key)}=${encodeURIComponent(q.value)}`)
        .join('&');
      const headers: Array<{ key: string; value: string; description?: string; disabled?: boolean }> = [];
      for (const p of (op?.parameters || []).filter((x: any) => x.in === 'header')) {
        headers.push({
          key: p.name,
          value: String(p?.schema?.example ?? ''),
          description: p.description || '',
          disabled: !p.required,
        });
      }

      const jsonMedia = op?.requestBody?.content?.['application/json'];
      let body: any = undefined;
      if (jsonMedia && ['POST', 'PUT', 'PATCH'].includes(method)) {
        headers.push({ key: 'Content-Type', value: 'application/json' });
        const example = getMediaExample(spec, jsonMedia);
        body = {
          mode: 'raw',
          raw: JSON.stringify(example ?? {}, null, 2),
          options: { raw: { language: 'json' } },
        };
      }

      const fullRawPath = pathSegments.join('/');
      const item: any = {
        name: op?.summary || `${method} ${rawPath}`,
        request: {
          method,
          header: headers,
          ...(body ? { body } : {}),
          url: {
            raw: `${protocol}://{{apiHost}}/${fullRawPath}${activeQueryStr ? `?${activeQueryStr}` : ''}`,
            protocol,
            host: ['{{apiHost}}'],
            path: pathSegments,
            ...(queryVars.length ? { query: queryVars } : {}),
            ...(pathVars.length ? { variable: pathVars } : {}),
          },
          description: op?.description || op?.summary || '',
          ...(isOperationPublic(spec, op) ? { auth: { type: 'noauth' } } : {}),
        },
        response: [],
      };

      tagMap.get(tag)!.push(item);
    }
  }

  return {
    info: {
      name: spec?.info?.title || 'DynamicQR Public REST API',
      description: spec?.info?.description || '',
      version: spec?.info?.version || '1.3.0',
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    auth: {
      type: 'bearer',
      bearer: [{ key: 'token', value: '{{apiKey}}', type: 'string' }],
    },
    variable: [
      { key: 'apiHost', value: hostValue, type: 'string' },
      { key: 'apiKey', value: 'dqr_test_YOUR_API_KEY', type: 'string' },
    ],
    item: Array.from(tagMap.entries()).map(([name, items]) => ({
      name,
      item: items,
    })),
  };
}
