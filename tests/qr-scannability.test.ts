import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateQrScannability } from '../lib/qr/scannability';

test('Workstream S: evaluateQrScannability rewards high contrast + 4-module quiet zone and flags risky designs', () => {
  const ideal = evaluateQrScannability({
    fgHex: '#11140F',
    bgHex: '#FFFFFF',
    quietZoneModules: 4,
    logoCoveragePct: 12,
    errorCorrection: 'H',
  });
  assert.equal(ideal.grade, 'excellent');
  assert.ok(ideal.contrastRatio >= 15);
  assert.equal(ideal.issues.length, 0);

  const risky = evaluateQrScannability({
    fgHex: '#DDDDDD',
    bgHex: '#FFFFFF',
    quietZoneModules: 1,
    logoCoveragePct: 30,
    errorCorrection: 'M',
  });
  assert.equal(risky.grade, 'risky');
  assert.ok(risky.issues.length >= 3);
});
