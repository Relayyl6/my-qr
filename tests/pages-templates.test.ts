import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PAGE_TEMPLATE_OUTLINES,
  createPageDocumentFromTemplate,
} from '../lib/pages/templates';
import { LOOKS_CATALOG } from '../lib/looks/catalog';

test('Workstreams U & V: 50 template outlines across 10 categories all resolve valid Looks and produce v2 PageDocuments', () => {
  assert.equal(PAGE_TEMPLATE_OUTLINES.length, 50);
  const categories = new Set(PAGE_TEMPLATE_OUTLINES.map((t) => t.category));
  assert.equal(categories.size, 10);

  const lookIds = new Set(LOOKS_CATALOG.map((l) => l.id));
  for (const tpl of PAGE_TEMPLATE_OUTLINES) {
    assert.ok(lookIds.has(tpl.defaultLookId), `Template ${tpl.id} references unknown Look ${tpl.defaultLookId}`);
  }

  const doc = createPageDocumentFromTemplate({
    id: 'pg_1',
    slug: 'twayo-atelier',
    title: 'Adorned by Twayo',
    templateId: 'atelier-lookbook',
  });
  assert.equal(doc.version, 2);
  assert.equal(doc.status, 'draft');
  assert.equal(doc.lookId, 'atelier-linen');
  assert.ok(doc.blocks.length >= 2);
});
