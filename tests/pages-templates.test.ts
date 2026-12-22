import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PAGE_TEMPLATE_OUTLINES,
  createPageDocumentFromTemplate,
} from '../lib/pages/templates';
import { TEMPLATE_PREVIEWS, applyLookToPreviewSpec } from '../lib/pages/templatePreviews';
import {
  buildDefaultPageContent,
  extractPageCustomContent,
  getTemplateFieldConfig,
  mergePageContentIntoSpec,
} from '../lib/pages/templateContent';
import { LOOKS_CATALOG } from '../lib/looks/catalog';

test('Workstreams U & V: Appendix A has exact 50 templates, exact category & tier counts, and valid Looks', () => {
  assert.equal(PAGE_TEMPLATE_OUTLINES.length, 50);

  // Appendix A exact category counts:
  // Link-in-bio 8, Digital card 7, Storefront 9, Food 7, Services 8, Events 6, Community 5
  const byCategory = (cat: string) => PAGE_TEMPLATE_OUTLINES.filter((t) => t.category === cat).length;
  assert.equal(byCategory('link_in_bio'), 8);
  assert.equal(byCategory('digital_card'), 7);
  assert.equal(byCategory('storefront'), 9);
  assert.equal(byCategory('food'), 7);
  assert.equal(byCategory('services'), 8);
  assert.equal(byCategory('events'), 6);
  assert.equal(byCategory('community'), 5);

  // Appendix A exact tier counts: Free 14, Pro 18, Plus 12, Ultra 6
  const byTier = (tier: string) => PAGE_TEMPLATE_OUTLINES.filter((t) => t.minTier === tier).length;
  assert.equal(byTier('free'), 14);
  assert.equal(byTier('pro'), 18);
  assert.equal(byTier('plus'), 12);
  assert.equal(byTier('ultra'), 6);

  const lookIds = new Set(LOOKS_CATALOG.map((l) => l.id));
  for (const tpl of PAGE_TEMPLATE_OUTLINES) {
    assert.ok(lookIds.has(tpl.defaultLookId), `Template ${tpl.id} references unknown Look ${tpl.defaultLookId}`);
  }

  const doc = createPageDocumentFromTemplate({
    id: 'pg_1',
    slug: 'adorned-by-twayo',
    title: 'Adorned by Twayo',
    templateId: 'tpl_jewellery_boutique',
  });
  assert.equal(doc.version, 2);
  assert.equal(doc.status, 'draft');
  assert.equal(doc.lookId, 'look_signature');
  assert.ok(doc.blocks.length >= 2);
});

test('All 50 page templates have unique visual preview specimens with broad layout diversity', () => {
  const layouts = new Set<string>();
  const brands = new Set<string>();
  for (const tpl of PAGE_TEMPLATE_OUTLINES) {
    const spec = TEMPLATE_PREVIEWS[tpl.id];
    assert.ok(spec, `Missing TEMPLATE_PREVIEWS entry for ${tpl.id}`);
    assert.ok(spec.brand.trim().length > 0, `Empty brand for ${tpl.id}`);
    assert.ok(spec.cta.trim().length > 0, `Empty cta for ${tpl.id}`);
    assert.ok(!brands.has(spec.brand), `Duplicate preview brand "${spec.brand}" on ${tpl.id}`);
    brands.add(spec.brand);
    layouts.add(spec.layout);
  }
  assert.ok(layouts.size >= 12, `Expected >= 12 distinct layout archetypes, got ${layouts.size}`);

  // Verify switching Looks visibly transforms template preview specs
  const base = TEMPLATE_PREVIEWS.tpl_clean_links;
  const gold = applyLookToPreviewSpec(base, 'look_executive_gold', 'look_classic');
  const paper = applyLookToPreviewSpec(base, 'look_paper', 'look_classic');
  assert.notEqual(gold.bg, base.bg);
  assert.notEqual(gold.bg, paper.bg);
  assert.equal(paper.font, 'serif');

  // Verify every single one of the 50 templates builds complete editable fields and merges cleanly
  for (const tpl of PAGE_TEMPLATE_OUTLINES) {
    const spec = TEMPLATE_PREVIEWS[tpl.id];
    const defaults = buildDefaultPageContent(tpl.id);
    const fieldCfg = getTemplateFieldConfig(spec);
    assert.ok(defaults.monogram && defaults.monogram.length >= 1, `Missing monogram default for ${tpl.id}`);
    assert.ok(fieldCfg.itemsSectionTitle.length > 0, `Missing items title for ${tpl.id}`);

    const merged = mergePageContentIntoSpec(spec, {
      title: 'Custom Brand',
      subtitle: 'Custom Tagline',
      monogram: 'CB',
      ctaLabel: 'Custom Action',
      secondaryCtaLabel: 'Second Action',
      badgeText: 'Custom Badge',
      items: [{ label: 'Custom Item', meta: 'Note', price: '₦5,000', url: 'https://example.com' }],
      contactRows: [{ icon: 'phone', value: '+2348000000000' }],
      stats: [{ value: '99%', label: 'Score' }],
    });
    assert.equal(merged.brand, 'Custom Brand');
    assert.equal(merged.monogram, 'CB');
    assert.equal(merged.cta, 'Custom Action');
    assert.equal(merged.secondaryCta, 'Second Action');
    assert.equal(merged.badgeText, 'Custom Badge');
    assert.equal(merged.items[0]?.label, 'Custom Item');
    assert.equal(merged.contactRows?.[0]?.value, '+2348000000000');
    assert.equal(merged.stats?.[0]?.value, '99%');

    const roundTrip = extractPageCustomContent({
      monogram: 'CB',
      badgeText: 'Featured',
      secondaryCtaLabel: 'Find Store',
      secondaryCtaUrl: 'javascript:alert(1)',
      items: [{ label: 'Coffee', meta: 'Hot', price: '₦3,500', url: 'example.com/coffee' }],
    });
    assert.equal(roundTrip.secondaryCtaUrl, ''); // javascript: rejected
    assert.equal(roundTrip.items?.[0]?.url, 'https://example.com/coffee');
  }
});
