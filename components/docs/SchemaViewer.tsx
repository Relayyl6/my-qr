'use client';

import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { formatSchemaType, getRefName, resolveSchemaRef, schemaIsType } from './openapiUtils';

export function renderJsonHighlighted(jsonText: string) {
  const lines = jsonText.split('\n');
  // Avoid massive DOM trees when displaying huge documents (e.g. full OpenAPI JSON response)
  if (lines.length > 600) {
    return jsonText;
  }
  return lines.map((line, idx) => {
    const keyMatch = line.match(/^(\s*)"([^"]+)":\s*(.*)$/);
    if (keyMatch) {
      const [, indent, key, rest] = keyMatch;
      const isStringVal = rest.startsWith('"');
      const isBoolOrNull = /^(true|false|null)/.test(rest);
      const isNumber = /^-?\d/.test(rest);
      const valClass = isStringVal
        ? 'text-[#007A52] dark:text-[#6EE7B7]'
        : isBoolOrNull
        ? 'text-purple-600 dark:text-purple-300'
        : isNumber
        ? 'text-amber-600 dark:text-amber-300'
        : 'text-foreground';
      return (
        <div key={idx} className="leading-5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] px-2 -mx-2 rounded">
          <span>{indent}</span>
          <span className="text-sky-700 dark:text-sky-300">&quot;{key}&quot;</span>
          <span className="text-muted-foreground">: </span>
          <span className={valClass}>{rest}</span>
        </div>
      );
    }
    return (
      <div
        key={idx}
        className="leading-5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] px-2 -mx-2 rounded text-muted-foreground"
      >
        {line}
      </div>
    );
  });
}

function ConstraintBadges({ schema }: { schema: any }) {
  const badges: string[] = [];
  if (schema?.minimum !== undefined) badges.push(`min: ${schema.minimum}`);
  if (schema?.maximum !== undefined) badges.push(`max: ${schema.maximum}`);
  if (schema?.minLength !== undefined) badges.push(`minLen: ${schema.minLength}`);
  if (schema?.maxLength !== undefined) badges.push(`maxLen: ${schema.maxLength}`);
  if (schema?.maxItems !== undefined) badges.push(`maxItems: ${schema.maxItems}`);
  if (schema?.minItems !== undefined) badges.push(`minItems: ${schema.minItems}`);
  if (schema?.pattern) badges.push(`pattern: ${schema.pattern}`);
  if (schema?.default !== undefined) badges.push(`default: ${JSON.stringify(schema.default)}`);
  if (badges.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1 mt-1">
      {badges.map((b) => (
        <span
          key={b}
          className="px-1.5 py-0.5 rounded bg-surface-2 border border-border font-mono text-[10px] text-muted-foreground"
        >
          {b}
        </span>
      ))}
    </div>
  );
}

function EnumPills({ values }: { values?: unknown[] }) {
  if (!Array.isArray(values) || values.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1 mt-1">
      <span className="text-[10px] font-mono text-muted-foreground uppercase">enum:</span>
      {values.map((v, idx) => (
        <code
          key={`${idx}:${JSON.stringify(v)}`}
          className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20 font-mono text-[10px]"
        >
          {JSON.stringify(v)}
        </code>
      ))}
    </div>
  );
}

function PropertyRow({
  name,
  schema,
  required,
  spec,
  depth,
}: {
  name: string;
  schema: any;
  required: boolean;
  spec: any;
  depth: number;
}) {
  const refName = getRefName(schema);
  const resolved = resolveSchemaRef(spec, schema);
  const isArraySchema = schemaIsType(resolved, 'array');
  const arrayItemRef = isArraySchema ? getRefName(resolved.items) : null;
  const resolvedItem = isArraySchema ? resolveSchemaRef(spec, resolved.items) : null;
  const isObjectWithProps = Boolean(resolved?.properties && Object.keys(resolved.properties).length > 0);
  const isArrayOfObjects = Boolean(
    isArraySchema && resolvedItem?.properties && Object.keys(resolvedItem.properties).length > 0
  );
  const isOneOf = Array.isArray(resolved?.oneOf);
  const isAllOf = Array.isArray(resolved?.allOf);
  const expandable = depth < 4 && (isObjectWithProps || isArrayOfObjects || isOneOf || isAllOf);

  const [open, setOpen] = useState(depth === 0 && Boolean(refName) === false && !isArrayOfObjects);

  return (
    <div className="border-b border-border/70 last:border-b-0">
      <div className="py-2 px-3 flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 text-xs">
        <div className="flex items-center gap-1.5 sm:w-52 shrink-0 min-w-0">
          {expandable ? (
            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              className="p-0.5 -ml-1 rounded hover:bg-surface-2 text-muted-foreground cursor-pointer shrink-0"
              aria-label={open ? `Collapse ${name}` : `Expand ${name}`}
            >
              <ChevronRight className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-90' : ''}`} />
            </button>
          ) : (
            <span className="w-3.5 shrink-0" />
          )}
          <code className="font-mono font-semibold text-foreground break-all">{name}</code>
          {required && (
            <span
              className="text-[10px] font-mono font-bold text-rose-600 dark:text-rose-400 shrink-0"
              title="Required field"
            >
              *
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-0.5 pl-4 sm:pl-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded bg-surface-2 border border-border font-mono text-[10.5px] font-semibold text-[#007A52] dark:text-[#00E9A3]">
              {formatSchemaType(schema)}
            </span>
            {refName && (
              <span className="text-[10px] font-mono text-muted-foreground">#/components/schemas/{refName}</span>
            )}
            {arrayItemRef && (
              <span className="text-[10px] font-mono text-muted-foreground">items → {arrayItemRef}</span>
            )}
          </div>
          {(schema?.description || resolved?.description) && (
            <p className="text-muted-foreground leading-relaxed text-[11.5px]">
              {schema?.description || resolved?.description}
            </p>
          )}
          <ConstraintBadges schema={resolved} />
          <EnumPills values={resolved?.enum} />
        </div>
      </div>

      {expandable && open && (
        <div className="ml-4 sm:ml-6 mr-2 mb-2 rounded-lg border border-border/80 bg-[#F7F8F5]/70 dark:bg-[#080B09]">
          {isObjectWithProps && (
            <SchemaViewer spec={spec} schema={resolved} depth={depth + 1} />
          )}
          {isArrayOfObjects && (
            <div>
              <div className="px-3 py-1.5 border-b border-border/60 font-mono text-[10px] uppercase text-muted-foreground">
                Array Item Properties {arrayItemRef ? `(${arrayItemRef})` : ''}
              </div>
              <SchemaViewer spec={spec} schema={resolvedItem} depth={depth + 1} />
            </div>
          )}
          {isOneOf && (
            <div className="divide-y divide-border/70">
              {resolved.oneOf.map((branch: any, idx: number) => (
                <div key={idx} className="p-2">
                  <span className="font-mono text-[10px] uppercase text-muted-foreground px-1">
                    Option {idx + 1}: {formatSchemaType(branch)}
                  </span>
                  <SchemaViewer spec={spec} schema={branch} depth={depth + 1} />
                </div>
              ))}
            </div>
          )}
          {isAllOf && (
            <div className="divide-y divide-border/70">
              {resolved.allOf.map((branch: any, idx: number) => (
                <div key={idx}>
                  <SchemaViewer spec={spec} schema={branch} depth={depth + 1} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function SchemaViewer({
  spec,
  schema,
  depth = 0,
}: {
  spec: any;
  schema: any;
  depth?: number;
}) {
  if (!schema) {
    return <p className="px-3 py-2 text-xs text-muted-foreground">No schema defined.</p>;
  }

  const resolved = resolveSchemaRef(spec, schema);

  if (Array.isArray(resolved?.allOf)) {
    return (
      <div className="divide-y divide-border/70">
        {resolved.allOf.map((part: any, i: number) => (
          <SchemaViewer key={i} spec={spec} schema={part} depth={depth} />
        ))}
      </div>
    );
  }

  if (resolved?.properties && Object.keys(resolved.properties).length > 0) {
    const reqSet = new Set<string>(Array.isArray(resolved.required) ? resolved.required : []);
    return (
      <div className="divide-y divide-border/70">
        {Object.entries<any>(resolved.properties).map(([propName, propSchema]) => (
          <PropertyRow
            key={propName}
            name={propName}
            schema={propSchema}
            required={reqSet.has(propName)}
            spec={spec}
            depth={depth}
          />
        ))}
      </div>
    );
  }

  if (Array.isArray(resolved?.oneOf) && depth < 4) {
    return (
      <div className="divide-y divide-border/70">
        {resolved.oneOf.map((part: any, i: number) => (
          <div key={i} className="p-2">
            <span className="font-mono text-[10px] uppercase text-muted-foreground px-1">
              Option {i + 1}: {formatSchemaType(part)}
            </span>
            <SchemaViewer spec={spec} schema={part} depth={depth + 1} />
          </div>
        ))}
      </div>
    );
  }

  if (schemaIsType(resolved, 'array') && resolved.items && depth < 4) {
    const itemRef = getRefName(resolved.items);
    const resolvedItem = resolveSchemaRef(spec, resolved.items);
    return (
      <div>
        <div className="px-3 py-1.5 border-b border-border/60 font-mono text-[10.5px] text-muted-foreground">
          array of <strong className="text-[#007A52] dark:text-[#00E9A3]">{itemRef || formatSchemaType(resolved.items)}</strong>
        </div>
        <SchemaViewer spec={spec} schema={resolvedItem} depth={depth + 1} />
      </div>
    );
  }

  return (
    <div className="px-3 py-2.5 text-xs space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="px-1.5 py-0.5 rounded bg-surface-2 border border-border font-mono text-[10.5px] font-semibold text-[#007A52] dark:text-[#00E9A3]">
          {formatSchemaType(resolved)}
        </span>
      </div>
      {resolved?.description && (
        <p className="text-muted-foreground text-[11.5px]">{resolved.description}</p>
      )}
      <ConstraintBadges schema={resolved} />
      <EnumPills values={resolved?.enum} />
    </div>
  );
}
