import { describe, it, expect } from 'vitest';
import { structuredChecks } from '../../src/score/checks/structured';
import { makeSignals } from '../helpers/signals';
import type { StoreProfile } from '../../src/types';

const p = (platform = 'unknown', extras?: Record<string, unknown>) =>
  ({ detection: { platform, confidence: 0, evidence: [] }, platformExtras: extras } as unknown as StoreProfile);
const run = (id: string, partial: Parameters<typeof makeSignals>[0], prof = p()) =>
  structuredChecks.find(c => c.id === id)!.run(makeSignals(partial), prof).status;

describe('structured data checks', () => {
  it('jsonld any', () => {
    expect(run('structured.any', { jsonLd: [{ '@type': 'Thing' }] })).toBe('pass');
    expect(run('structured.any', {})).toBe('fail');
  });
  it('organization/store schema', () => {
    expect(run('structured.org', { jsonLd: [{ '@type': 'Organization', name: 'x' }] })).toBe('pass');
    expect(run('structured.org', { jsonLd: [{ '@type': 'Store', name: 'x' }] })).toBe('pass');
    expect(run('structured.org', {})).toBe('fail');
  });
  it('product: pass with offers, warn without offers, fail on product page without schema, na elsewhere', () => {
    const product = { '@type': 'Product', name: 'x', offers: { price: '10', priceCurrency: 'SAR' } };
    expect(run('structured.product', { jsonLd: [product] })).toBe('pass');
    expect(run('structured.product', { jsonLd: [{ '@type': 'Product', name: 'x' }] })).toBe('warn');
    expect(run('structured.product', { url: 'https://x.example/products/perfume' })).toBe('fail');
    expect(run('structured.product', { url: 'https://x.example/about' })).toBe('na');
  });
  it('product: salla page slug marks product pages', () => {
    const prof = p('salla', { page: { slug: 'product' } });
    expect(run('structured.product', {}, prof)).toBe('fail');
  });
  it('breadcrumbs and faq schema', () => {
    expect(run('structured.breadcrumb', { jsonLd: [{ '@type': 'BreadcrumbList' }] })).toBe('pass');
    expect(run('structured.breadcrumb', {})).toBe('warn');
    expect(run('structured.faq', { jsonLd: [{ '@type': 'FAQPage' }] })).toBe('pass');
    expect(run('structured.faq', {
      anchors: [{ href: '/faq', text: 'الأسئلة الشائعة' }],
    })).toBe('warn'); // FAQ exists but no schema
    expect(run('structured.faq', {})).toBe('na'); // no FAQ at all
  });
  it('every non-pass structured check carries bilingual fix advice', () => {
    for (const c of structuredChecks) {
      const fix = c.fix?.('salla');
      expect(fix?.ar, c.id).toBeTruthy();
      expect(fix?.en, c.id).toBeTruthy();
    }
  });
});
