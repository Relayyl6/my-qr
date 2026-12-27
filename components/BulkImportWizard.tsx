'use client';

import { useMemo, useState } from 'react';
import {
  Layers,
  Loader2,
  CheckCircle,
  X,
  Upload,
  Download,
  RotateCcw,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { evaluatePublishRequirements, type GatedFeatureKey } from '@/lib/plans';
import { savePendingDraft } from '@/lib/drafts';
import { PublishDraftBar, PremiumTag } from '@/components/PublishDraftBar';
import { exportBulkResultsCsv, type BulkDryRunSummary } from '@/lib/import/registry';

interface BulkImportWizardProps {
  userTier?: string;
  isAdmin?: boolean;
  onImportComplete?: () => void;
  onClose?: () => void;
}

type ImportKind = 'dynamic_link' | 'short_link' | 'wifi' | 'vcard' | 'business_profile';
type ImportMode = 'create' | 'update' | 'upsert';

const KIND_META: Array<{ id: ImportKind; label: string; sampleCsv: string }> = [
  {
    id: 'dynamic_link',
    label: 'Dynamic QR Links',
    sampleCsv:
      'destination_url,label,custom_back_half\nhttps://example.com/lunch-menu,Lunch Menu Tent,lunch-tent\nhttps://example.com/dinner-menu,Dinner Menu Tent,dinner-tent',
  },
  {
    id: 'short_link',
    label: 'Short Links',
    sampleCsv:
      'destination_url,label,custom_back_half\nhttps://example.com/launch,Launch Post,launch-26\nhttps://example.com/press,Press Kit,press-kit',
  },
  {
    id: 'wifi',
    label: 'Wi-Fi QR Batch',
    sampleCsv:
      'destination_url,label,custom_back_half\nhttps://example.com/wifi-lobby,Lobby Guest Wi-Fi,wifi-lobby\nhttps://example.com/wifi-patio,Patio Wi-Fi,wifi-patio',
  },
  {
    id: 'vcard',
    label: 'Team vCards',
    sampleCsv:
      'destination_url,label,custom_back_half\nhttps://example.com/team/ada,Ada Okafor,ada-vcard\nhttps://example.com/team/sam,Sam Bello,sam-vcard',
  },
  {
    id: 'business_profile',
    label: 'Business Profiles',
    sampleCsv:
      'destination_url,label,custom_back_half\nhttps://example.com/store-lagos,Lagos Flagship,lagos-store\nhttps://example.com/store-abuja,Abuja Studio,abuja-store',
  },
];

export function parseBulkImportLines(rawText: string): { destinationUrl: string; label?: string; customBackHalf?: string }[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines
    .filter((line, idx) => !(idx === 0 && /^destination_url|^url\b/i.test(line)))
    .map((line) => {
      const parts = line.split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
      return {
        destinationUrl: parts[0] || '',
        label: parts[1] || undefined,
        customBackHalf: parts[2] || undefined,
      };
    });
}

export function createLocalFallback(items: { destinationUrl: string; label?: string }[]) {
  return {
    totalItemsProcessed: items.length,
    summary: `Prepared ${items.length} destination items for bulk import.`,
    campaigns: [
      {
        campaignName: 'Bulk Import Batch',
        category: 'Direct Import',
        suggestedStrategy: 'Validated short links with per-row rollback support.',
        items: items.map((it, idx) => {
          let slug = `asset-${idx + 1}`;
          try {
            const u = new URL(it.destinationUrl);
            slug = u.hostname.replace('www.', '').split('.')[0] || slug;
          } catch {}
          return {
            destinationUrl: it.destinationUrl,
            label: it.label || `Asset #${idx + 1}`,
            shortCode: `${slug}-${Math.floor(100 + Math.random() * 900)}`,
            tags: ['bulk-import'],
          };
        }),
      },
    ],
  };
}

interface EditableRow {
  rowNumber: number;
  destinationUrl: string;
  label: string;
  customBackHalf: string;
}

export default function BulkImportWizard({
  userTier = 'free',
  isAdmin = false,
  onImportComplete,
  onClose,
}: BulkImportWizardProps) {
  const isEligible = isAdmin || ['pro', 'plus', 'ultra'].includes(userTier.toLowerCase());
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [kind, setKind] = useState<ImportKind>('dynamic_link');
  const [mode, setMode] = useState<ImportMode>('create');
  const [sourceFileName, setSourceFileName] = useState<string>('');
  const [rawText, setRawText] = useState(KIND_META[0].sampleCsv);
  const [colUrlIdx, setColUrlIdx] = useState(0);
  const [colLabelIdx, setColLabelIdx] = useState(1);
  const [colSlugIdx, setColSlugIdx] = useState(2);
  const [utmSource, setUtmSource] = useState('');
  const [utmMedium, setUtmMedium] = useState('');

  const [editableRows, setEditableRows] = useState<EditableRow[]>([]);
  const [dryRunSummary, setDryRunSummary] = useState<BulkDryRunSummary | null>(null);
  const [validating, setValidating] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [reverting, setReverting] = useState(false);
  const [committedJob, setCommittedJob] = useState<{
    id: string;
    status: string;
    createdCount: number;
    failedCount: number;
    totalRows: number;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const parsedGrid = useMemo(() => {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    return lines.map((l) => l.split(',').map((c) => c.trim().replace(/^"|"$/g, '')));
  }, [rawText]);

  const headerRow = parsedGrid[0] || ['destination_url', 'label', 'custom_back_half'];
  const hasHeader = /^destination|^url|^link/i.test(headerRow[0] || '');
  const dataGrid = hasHeader ? parsedGrid.slice(1) : parsedGrid;

  const handleFileUpload = (file: File | null) => {
    if (!file) return;
    setSourceFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleDownloadTemplate = () => {
    const meta = KIND_META.find((k) => k.id === kind) || KIND_META[0];
    const blob = new Blob([meta.sampleCsv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dynamicqr-${kind}-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const buildRowsFromMapping = (): EditableRow[] => {
    return dataGrid
      .filter((r) => r.some((cell) => cell.length > 0))
      .map((cols, idx) => ({
        rowNumber: idx + 1,
        destinationUrl: cols[colUrlIdx] || '',
        label: cols[colLabelIdx] || '',
        customBackHalf: cols[colSlugIdx] || '',
      }));
  };

  const runDryRun = async (rowsToCheck: EditableRow[]) => {
    if (rowsToCheck.length === 0) {
      setErrorMsg('Add at least one row to run dry-run validation.');
      return;
    }
    setValidating(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/import/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          mode,
          commit: false,
          sourceFileName: sourceFileName || undefined,
          rows: rowsToCheck.map((r) => ({
            rowNumber: r.rowNumber,
            destinationUrl: r.destinationUrl,
            label: r.label || undefined,
            customBackHalf: r.customBackHalf || undefined,
          })),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(d.error || 'Dry-run validation failed.');
        return;
      }
      setDryRunSummary(d.summary);
      setStep(3);
    } catch {
      setErrorMsg('Network error during dry-run validation.');
    } finally {
      setValidating(false);
    }
  };

  const handleGoToMap = () => {
    setErrorMsg(null);
    if (dataGrid.length === 0) {
      setErrorMsg('Paste or upload at least one data row first.');
      return;
    }
    setStep(2);
  };

  const handleGoToReview = async () => {
    const mapped = buildRowsFromMapping();
    setEditableRows(mapped);
    await runDryRun(mapped);
  };

  const handleCommitImport = async () => {
    setCommitting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const rowsWithUtm = editableRows.map((r) => {
        let dest = r.destinationUrl.trim();
        if (dest && (utmSource.trim() || utmMedium.trim())) {
          try {
            const u = new URL(/^https?:\/\//i.test(dest) ? dest : `https://${dest}`);
            if (utmSource.trim() && !u.searchParams.has('utm_source')) u.searchParams.set('utm_source', utmSource.trim());
            if (utmMedium.trim() && !u.searchParams.has('utm_medium')) u.searchParams.set('utm_medium', utmMedium.trim());
            dest = u.toString();
          } catch {}
        }
        return {
          rowNumber: r.rowNumber,
          destinationUrl: dest,
          label: r.label || undefined,
          customBackHalf: r.customBackHalf || undefined,
        };
      });

      const res = await fetch('/api/import/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          mode,
          commit: true,
          sourceFileName: sourceFileName || `${kind}-import.csv`,
          rows: rowsWithUtm,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(d.error || 'Import commit failed.');
        return;
      }
      setCommittedJob(d.job);
      setDryRunSummary(d.summary || dryRunSummary);
      setStep(5);
      setStatusMsg(`Imported ${d.job.createdCount} of ${d.job.totalRows} rows.`);
      onImportComplete?.();
    } catch {
      setErrorMsg('Network error while committing import.');
    } finally {
      setCommitting(false);
    }
  };

  const handleRevertImport = async () => {
    if (!committedJob || reverting) return;
    setReverting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/import/jobs/${encodeURIComponent(committedJob.id)}/revert`, {
        method: 'POST',
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(d.error || 'Could not undo this import.');
        return;
      }
      setCommittedJob((prev) => (prev ? { ...prev, status: 'reverted' } : null));
      setStatusMsg(`Reverted import (${d.revertedCount ?? 0} created items removed).`);
      onImportComplete?.();
    } catch {
      setErrorMsg('Network error while reverting import.');
    } finally {
      setReverting(false);
    }
  };

  const handleDownloadResultsCsv = () => {
    if (!dryRunSummary) return;
    const csv = exportBulkResultsCsv(
      dryRunSummary.rows.map((r) => ({
        label: r.label,
        shortUrl: r.customBackHalf ? `/${r.customBackHalf}` : '(auto)',
        destinationUrl: r.normalizedUrl || '',
        status: r.ok ? 'valid' : r.errors.join('; '),
      }))
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `import-results-${committedJob?.id || 'preview'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalValidRows = dryRunSummary ? dryRunSummary.validCount : dataGrid.length;
  const bulkEvaluation = evaluatePublishRequirements({
    userTier,
    isAdmin,
    features: ['bulk_import'] as GatedFeatureKey[],
    quotas: [{ key: 'link_slots', neededTotal: totalValidRows, selector: (e) => e.link_slots }],
  });

  const handleSaveDraft = () => {
    savePendingDraft({
      tool: 'qr_link',
      itemId: 'bulk-import',
      section: 'links',
      payload: { kind, mode, rawText },
    });
    setStatusMsg('Bulk import batch saved as draft.');
  };

  const STEPS = ['1. Source', '2. Map', '3. Dry-Run', '4. Options', '5. Results'] as const;

  return (
    <div className="rounded-3xl border border-border bg-surface-1 text-foreground p-5 sm:p-6 shadow-2xl space-y-4 max-w-3xl w-full max-h-[90vh] flex flex-col">
      <div className="flex items-center justify-between shrink-0 pb-3 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-brand/15 flex items-center justify-center">
            <Layers className="w-4 h-4 text-brand" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[15px] font-bold">Bulk Import Wizard</h3>
              {!isEligible && <PremiumTag tier="pro" label="Bulk Import" />}
            </div>
            <p className="text-xs text-muted-foreground">
              5-step validated CSV import with dry-run preview and 24-hour 1-click undo.
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bulk import wizard"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-surface-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0">
        {STEPS.map((label, idx) => {
          const num = (idx + 1) as 1 | 2 | 3 | 4 | 5;
          const active = step === num;
          const done = step > num;
          return (
            <span
              key={label}
              className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold whitespace-nowrap ${
                active
                  ? 'bg-brand text-brand-foreground'
                  : done
                  ? 'bg-brand/15 text-brand'
                  : 'bg-surface-2 text-muted-foreground'
              }`}
            >
              {label}
            </span>
          );
        })}
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-xl bg-destructive/10 border border-destructive/30 px-3.5 py-2.5 text-xs text-foreground flex items-center gap-2 shrink-0">
          <AlertTriangle className="w-4 h-4 text-destructive shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="overflow-y-auto flex-1 space-y-4">
        {/* STEP 1: RESOURCE KIND + CSV / PASTE */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-muted-foreground">Resource Kind</span>
              <div className="flex flex-wrap gap-1.5">
                {KIND_META.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => {
                      setKind(k.id);
                      setRawText(k.sampleCsv);
                    }}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      kind === k.id
                        ? 'bg-brand text-brand-foreground border-brand'
                        : 'bg-surface-2 text-muted-foreground border-border hover:text-foreground'
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="min-h-[40px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-brand" />
                <span>{sourceFileName ? `File: ${sourceFileName}` : 'Upload CSV file'}</span>
                <input
                  type="file"
                  accept=".csv,text/csv,text/plain"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
                />
              </label>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="min-h-[40px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download sample CSV</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted-foreground">
                Paste CSV rows (header optional: <code className="font-mono text-brand">destination_url, label, custom_back_half</code>)
              </label>
              <textarea
                rows={7}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-2 p-3 text-xs font-mono text-foreground outline-none focus:border-brand resize-none"
              />
              <p className="text-[11px] text-muted-foreground">
                Detected <strong>{dataGrid.length}</strong> data row{dataGrid.length === 1 ? '' : 's'}.
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleGoToMap}
                className="min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Map Columns</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: MAP COLUMNS */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: 'Destination URL column *', val: colUrlIdx, set: setColUrlIdx },
                { label: 'Label / Title column', val: colLabelIdx, set: setColLabelIdx },
                { label: 'Custom Back-Half column', val: colSlugIdx, set: setColSlugIdx },
              ].map((m) => (
                <label key={m.label} className="space-y-1 text-xs">
                  <span className="font-semibold text-muted-foreground">{m.label}</span>
                  <select
                    value={m.val}
                    onChange={(e) => m.set(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-xs"
                  >
                    {headerRow.map((col, idx) => (
                      <option key={idx} value={idx}>
                        Column {idx + 1}: {col || `(col ${idx + 1})`}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            <div className="rounded-xl border border-border overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-2 text-muted-foreground font-mono text-[10.5px] uppercase">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Destination</th>
                    <th className="px-3 py-2">Label</th>
                    <th className="px-3 py-2">Back-Half</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {dataGrid.slice(0, 5).map((r, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 font-mono text-muted-foreground">{i + 1}</td>
                      <td className="px-3 py-2 font-mono truncate max-w-[200px]">{r[colUrlIdx] || '—'}</td>
                      <td className="px-3 py-2 truncate max-w-[140px]">{r[colLabelIdx] || '—'}</td>
                      <td className="px-3 py-2 font-mono">{r[colSlugIdx] || '(auto)'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[44px] px-4 rounded-xl bg-surface-2 border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                disabled={validating}
                onClick={handleGoToReview}
                className="min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {validating ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>Run Dry-Run Check</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: DRY-RUN REVIEW WITH INLINE EDIT */}
        {step === 3 && dryRunSummary && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-surface-2 border border-border p-3">
                <span className="text-[10.5px] font-mono uppercase text-muted-foreground block">Total</span>
                <strong className="text-base font-mono">{dryRunSummary.total}</strong>
              </div>
              <div className="rounded-xl bg-brand/10 border border-brand/25 p-3">
                <span className="text-[10.5px] font-mono uppercase text-brand block">Valid</span>
                <strong className="text-base font-mono text-brand">{dryRunSummary.validCount}</strong>
              </div>
              <div className="rounded-xl bg-destructive/10 border border-destructive/25 p-3">
                <span className="text-[10.5px] font-mono uppercase text-destructive block">Needs Fix</span>
                <strong className="text-base font-mono text-destructive">{dryRunSummary.invalidCount}</strong>
              </div>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {editableRows.map((row, idx) => {
                const res = dryRunSummary.rows[idx];
                const ok = res ? res.ok : true;
                return (
                  <div
                    key={row.rowNumber}
                    className={`rounded-xl border p-3 space-y-2 ${
                      ok ? 'border-border bg-surface-2/50' : 'border-destructive/40 bg-destructive/5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold">Row #{row.rowNumber}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                          ok ? 'bg-brand/15 text-brand' : 'bg-destructive/15 text-destructive'
                        }`}
                      >
                        {ok ? 'Valid' : 'Error'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={row.destinationUrl}
                        onChange={(e) =>
                          setEditableRows((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, destinationUrl: e.target.value } : x))
                          )
                        }
                        placeholder="https://..."
                        className="rounded-lg bg-surface-1 border border-border px-2.5 py-1.5 text-xs font-mono"
                      />
                      <input
                        type="text"
                        value={row.label}
                        onChange={(e) =>
                          setEditableRows((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                          )
                        }
                        placeholder="Label"
                        className="rounded-lg bg-surface-1 border border-border px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={row.customBackHalf}
                        onChange={(e) =>
                          setEditableRows((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, customBackHalf: e.target.value } : x))
                          )
                        }
                        placeholder="Back-half (optional)"
                        className="rounded-lg bg-surface-1 border border-border px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    {res && res.errors.length > 0 && (
                      <p className="text-[11px] text-destructive">{res.errors.join(' · ')}</p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => runDryRun(editableRows)}
                disabled={validating}
                className="min-h-[44px] px-4 rounded-xl bg-surface-2 border border-border text-xs font-semibold cursor-pointer"
              >
                {validating ? 'Re-checking…' : 'Re-validate edits'}
              </button>
              <button
                type="button"
                disabled={dryRunSummary.validCount === 0}
                onClick={() => setStep(4)}
                className="min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <span>Options &amp; Publish</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: OPTIONS & MODE */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-muted-foreground">Write Mode</span>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as ImportMode)}
                  className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-xs"
                >
                  <option value="create">Create new only</option>
                  <option value="upsert">Upsert (create or update)</option>
                  <option value="update">Update existing only</option>
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-muted-foreground">Default utm_source (optional)</span>
                <input
                  type="text"
                  value={utmSource}
                  onChange={(e) => setUtmSource(e.target.value)}
                  placeholder="e.g. qr_print"
                  className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-xs font-mono"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-muted-foreground">Default utm_medium (optional)</span>
                <input
                  type="text"
                  value={utmMedium}
                  onChange={(e) => setUtmMedium(e.target.value)}
                  placeholder="e.g. packaging"
                  className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-xs font-mono"
                />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="min-h-[44px] text-xs font-semibold text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer self-start"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to dry-run</span>
              </button>

              <PublishDraftBar
                evaluation={bulkEvaluation}
                onSaveDraft={handleSaveDraft}
                onPublish={handleCommitImport}
                onBeforeUpgrade={handleSaveDraft}
                isPublishing={committing}
                publishLabel={`Import ${totalValidRows} Valid Rows`}
                returnTo="/#workspace?section=links"
              />
            </div>
          </div>
        )}

        {/* STEP 5: RESULTS + ERROR CSV + 1-CLICK REVERT */}
        {step === 5 && committedJob && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-brand/10 border border-brand/25 p-5 space-y-2">
              <div className="flex items-center gap-2 text-brand font-bold text-sm">
                <CheckCircle className="w-5 h-5" />
                <span>
                  {committedJob.status === 'reverted' ? 'Import Reverted' : 'Import Complete'}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Job <code className="font-mono text-foreground">{committedJob.id}</code> · Created{' '}
                <strong>{committedJob.createdCount}</strong> · Failed <strong>{committedJob.failedCount}</strong> of{' '}
                <strong>{committedJob.totalRows}</strong> rows.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleDownloadResultsCsv}
                className="min-h-[44px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Results / Error CSV</span>
              </button>

              {committedJob.status !== 'reverted' && (
                <button
                  type="button"
                  disabled={reverting}
                  onClick={handleRevertImport}
                  className="min-h-[44px] px-4 rounded-xl bg-destructive/10 hover:bg-destructive/20 border border-destructive/30 text-destructive text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {reverting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                  <span>Undo Import (24h window)</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {statusMsg && (
        <p className="text-xs font-medium text-brand text-center shrink-0">{statusMsg}</p>
      )}
    </div>
  );
}
