/**
 * Automated Appendix B verifier for docs/audit-2026-12.md.
 * Checks all 17 required headings and enforces canonical finding status enum:
 *   fixed | deferred | needs-decision
 */
import fs from 'node:fs';
import path from 'node:path';

const AUDIT_PATH = path.resolve(process.cwd(), 'docs/audit-2026-12.md');

const REQUIRED_SECTIONS = [
  '## 1.',
  '## 2.',
  '## 3.',
  '## 4.',
  '## 5.',
  '## 6.',
  '## 7.',
  '## 8.',
  '## 9.',
  '## 10.',
  '## 11.',
  '## 12.',
  '## 13.',
  '## 14.',
  '## 15.',
  '## 16.',
  '## 17.',
];

const ALLOWED_STATUSES = new Set(['fixed', 'deferred', 'needs-decision']);

function main() {
  if (!fs.existsSync(AUDIT_PATH)) {
    console.error(`FAIL: Missing ${AUDIT_PATH}`);
    process.exit(1);
  }
  const content = fs.readFileSync(AUDIT_PATH, 'utf8');
  const missing: string[] = [];
  for (const heading of REQUIRED_SECTIONS) {
    if (!content.includes(heading)) {
      missing.push(heading);
    }
  }
  if (missing.length > 0) {
    console.error(`FAIL: Missing Appendix B sections in docs/audit-2026-12.md: ${missing.join(', ')}`);
    process.exit(1);
  }

  // Check Final Execution Ledger status cells match canonical enum
  const ledgerIdx = content.indexOf('## Final Upgrade Execution Ledger');
  const invalidStatuses: string[] = [];
  if (ledgerIdx !== -1) {
    const lines = content.slice(ledgerIdx).split(/\r?\n/);
    for (const line of lines) {
      if (!line.startsWith('| **')) continue;
      const cells = line.split('|').map((c) => c.trim());
      if (cells.length >= 3) {
        const rawStatus = cells[2].replace(/`/g, '').trim();
        if (!ALLOWED_STATUSES.has(rawStatus)) {
          invalidStatuses.push(`${cells[1]} -> "${rawStatus}"`);
        }
      }
    }
  }
  if (invalidStatuses.length > 0) {
    console.error(`FAIL: Non-canonical status values in execution ledger:\n  ${invalidStatuses.join('\n  ')}`);
    process.exit(1);
  }

  // Guard against stale statements flagged in Pass-2 audit
  const staleChecks: Array<{ needle: string; reason: string }> = [
    { needle: 'animejs` (not yet installed', reason: 'animejs@5.1.0 is installed and wrapped in lib/motion.ts' },
  ];
  const staleHits = staleChecks.filter((c) => content.includes(c.needle));
  if (staleHits.length > 0) {
    console.error(`FAIL: Stale audit statements found:\n  ${staleHits.map((s) => `${s.needle} (${s.reason})`).join('\n  ')}`);
    process.exit(1);
  }

  console.log('PASS: Appendix B verification succeeded (17/17 sections, canonical statuses, no stale markers).');
}

main();
