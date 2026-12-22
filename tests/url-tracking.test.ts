import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateDestinationUrl,
  applyTracking,
  escapeCsvCell,
} from '../lib/url/validateAndTrack';

test('Workstream P/M3: validateDestinationUrl blocks dangerous schemes, private IPs, redirect loops, and shorteners', () => {
  assert.equal(validateDestinationUrl('javascript:alert(1)').ok, false);
  assert.equal(validateDestinationUrl('data:text/html,hi').ok, false);
  assert.equal(validateDestinationUrl('http://localhost:3000/test').ok, false);
  assert.equal(validateDestinationUrl('http://127.0.0.1/admin').ok, false);
  assert.equal(validateDestinationUrl('http://192.168.1.5/router').ok, false);
  assert.equal(validateDestinationUrl('https://my-qr-sandy.vercel.app/abc').ok, false);
  assert.equal(validateDestinationUrl('https://bit.ly/3xyz').ok, false);

  const autoHttps = validateDestinationUrl('example.com/menu');
  assert.equal(autoHttps.ok, true);
  if (autoHttps.ok) {
    assert.equal(autoHttps.url, 'https://example.com/menu');
    assert.ok(autoHttps.warnings.length >= 1);
  }
});

test('Workstream P4: applyTracking preserves existing query params & hash and honors conflictPolicy', () => {
  const base = 'https://shop.example.com/item?ref=42&utm_source=old#reviews';

  const kept = applyTracking(base, {
    params: { source: 'qr', medium: 'print', campaign: 'launch' },
    conflictPolicy: 'keep_existing',
  });
  const keptUrl = new URL(kept);
  assert.equal(keptUrl.searchParams.get('ref'), '42');
  assert.equal(keptUrl.searchParams.get('utm_source'), 'old');
  assert.equal(keptUrl.searchParams.get('utm_medium'), 'print');
  assert.equal(keptUrl.searchParams.get('utm_campaign'), 'launch');
  assert.equal(keptUrl.hash, '#reviews');

  const overwritten = applyTracking(base, {
    params: { source: 'qr', medium: 'print' },
    conflictPolicy: 'overwrite',
  });
  const overwrittenUrl = new URL(overwritten);
  assert.equal(overwrittenUrl.searchParams.get('utm_source'), 'qr');
  assert.equal(overwrittenUrl.searchParams.get('ref'), '42');
  assert.equal(overwrittenUrl.hash, '#reviews');
});

test('Workstream M3: escapeCsvCell neutralizes spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
  assert.equal(escapeCsvCell('+SUM(A1:A2)'), "'+SUM(A1:A2)");
  assert.equal(escapeCsvCell('-1+1'), "'-1+1");
  assert.equal(escapeCsvCell('@HYPERLINK("x")'), `"'@HYPERLINK(""x"")"`);
  assert.equal(escapeCsvCell('Plain label'), 'Plain label');
});
