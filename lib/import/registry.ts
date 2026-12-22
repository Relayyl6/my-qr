// lib/import/registry.ts — Registry-driven 5-step Bulk Import engine (Workstream M)
import { validateDestinationUrl, escapeCsvCell } from '@/lib/url/validateAndTrack';
import { validateCustomBackHalf } from '@/lib/short-url';

export type ImportResourceKind = 'links' | 'vcards' | 'menu_items';

export interface BulkLinkRowInput {
  rowNumber: number;
  destinationUrl: string;
  label?: string;
  customBackHalf?: string;
}

export interface BulkRowValidationResult {
  rowNumber: number;
  ok: boolean;
  normalizedUrl?: string;
  label: string;
  customBackHalf?: string;
  errors: string[];
  warnings: string[];
}

export interface BulkDryRunSummary {
  total: number;
  validCount: number;
  invalidCount: number;
  duplicateBackHalves: string[];
  rows: BulkRowValidationResult[];
}

export function validateBulkLinkRows(
  rows: BulkLinkRowInput[],
  existingCodes: ReadonlySet<string> = new Set()
): BulkDryRunSummary {
  const seenCodes = new Set<string>();
  const duplicateBackHalves: string[] = [];
  const results: BulkRowValidationResult[] = [];

  for (const row of rows) {
    const errors: string[] = [];
    const warnings: string[] = [];

    const urlRes = validateDestinationUrl(row.destinationUrl);
    let normalizedUrl: string | undefined;
    if (!urlRes.ok) {
      errors.push(urlRes.message);
    } else {
      normalizedUrl = urlRes.url;
      warnings.push(...urlRes.warnings);
    }

    let cleanBackHalf: string | undefined;
    if (row.customBackHalf?.trim()) {
      const candidate = row.customBackHalf.trim();
      const bhCheck = validateCustomBackHalf(candidate);
      if (!bhCheck.ok) {
        errors.push(bhCheck.message);
      } else {
        const lower = candidate.toLowerCase();
        if (existingCodes.has(lower) || seenCodes.has(lower)) {
          errors.push(`Back-half "${candidate}" is already taken or duplicated in this import.`);
          duplicateBackHalves.push(candidate);
        } else {
          seenCodes.add(lower);
          cleanBackHalf = candidate;
        }
      }
    }

    results.push({
      rowNumber: row.rowNumber,
      ok: errors.length === 0,
      normalizedUrl,
      label: (row.label || '').trim().slice(0, 80) || `Imported Link #${row.rowNumber}`,
      customBackHalf: cleanBackHalf,
      errors,
      warnings,
    });
  }

  const validCount = results.filter((r) => r.ok).length;
  return {
    total: results.length,
    validCount,
    invalidCount: results.length - validCount,
    duplicateBackHalves,
    rows: results,
  };
}

export function exportBulkResultsCsv(
  rows: Array<{ label: string; shortUrl: string; destinationUrl: string; status: string }>
): string {
  const header = ['Label', 'Short URL', 'Destination URL', 'Status'].join(',');
  const body = rows.map((r) =>
    [
      escapeCsvCell(r.label),
      escapeCsvCell(r.shortUrl),
      escapeCsvCell(r.destinationUrl),
      escapeCsvCell(r.status),
    ].join(',')
  );
  return [header, ...body].join('\r\n');
}
