import { describe, it, expect } from 'vitest';
import { onpageChecks } from '../../src/score/checks/onpage';
import { makeSignals } from '../helpers/signals';
import type { StoreProfile } from '../../src/types';

const p = { detection: { platform: 'unknown', confidence: 0, evidence: [] } } as unknown as StoreProfile;
const run = (id: string, partial: Parameters<typeof makeSignals>[0]) =>
  onpageChecks.find(c => c.id === id)!.run(makeSignals(partial), p).status;

describe('onpage checks', () => {
  it('title: fail missing, warn bad length, pass good', () => {
    expect(run('onpage.title', {})).toBe('fail');
    expect(run('onpage.title', { title: 'short' })).toBe('warn');
    expect(run('onpage.title', { title: 'متجر لافيرن للعطور الفاخرة | تسوق أونلاين' })).toBe('pass');
  });
  it('meta description: fail missing, warn bad length, pass 50-160', () => {
    expect(run('onpage.metaDescription', {})).toBe('fail');
    expect(run('onpage.metaDescription', { metas: { description: 'x'.repeat(30) } })).toBe('warn');
    expect(run('onpage.metaDescription', { metas: { description: 'x'.repeat(100) } })).toBe('pass');
  });
  it('h1: pass exactly one, fail zero, warn multiple', () => {
    expect(run('onpage.h1', { headings: [1, 2, 2] })).toBe('pass');
    expect(run('onpage.h1', { headings: [2, 3] })).toBe('fail');
    expect(run('onpage.h1', { headings: [1, 1, 2] })).toBe('warn');
  });
  it('heading order: warn on skipped level', () => {
    expect(run('onpage.headingOrder', { headings: [1, 2, 4] })).toBe('warn');
    expect(run('onpage.headingOrder', { headings: [1, 2, 3] })).toBe('pass');
    expect(run('onpage.headingOrder', { headings: [] })).toBe('na');
  });
  it('image alts: pass >=80%, warn 50-79%, fail <50%, na no images', () => {
    expect(run('onpage.imgAlt', { images: { total: 10, withAlt: 9 } })).toBe('pass');
    expect(run('onpage.imgAlt', { images: { total: 10, withAlt: 6 } })).toBe('warn');
    expect(run('onpage.imgAlt', { images: { total: 10, withAlt: 2 } })).toBe('fail');
    expect(run('onpage.imgAlt', { images: { total: 0, withAlt: 0 } })).toBe('na');
  });
  it('html lang set', () => {
    expect(run('onpage.htmlLang', { htmlLang: 'ar' })).toBe('pass');
    expect(run('onpage.htmlLang', {})).toBe('fail');
  });
  it('every non-pass onpage check carries bilingual fix advice', () => {
    for (const c of onpageChecks) {
      const fix = c.fix?.('salla');
      expect(fix?.ar, c.id).toBeTruthy();
      expect(fix?.en, c.id).toBeTruthy();
    }
  });
});
