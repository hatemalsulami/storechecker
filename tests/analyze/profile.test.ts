import { describe, it, expect } from 'vitest';
import { buildProfile } from '../../src/analyze/profile';
import { makeSignals } from '../helpers/signals';
import { sallaConfig } from '../fixtures/salla-config';

describe('buildProfile', () => {
  it('salla page: platform extractor wins, DOM fills gaps', () => {
    const p = buildProfile(makeSignals({
      url: 'https://laverne.com/ar/',
      probe: { salla: sallaConfig },
      htmlLang: 'ar',
    }));
    expect(p.detection.platform).toBe('salla');
    expect(p.store.name).toBe('لافيرن - Official website');
    expect(p.colors.primary).toBe('#000000');
    expect(p.languages.map(l => l.code)).toEqual(['ar', 'en']);
    expect(p.currencies.find(c => c.isDefault)?.code).toBe('SAR');
  });

  it('unknown platform: falls back to DOM-derived values', () => {
    const p = buildProfile(makeSignals({
      url: 'https://x.example/',
      htmlLang: 'en',
      hreflangs: [{ lang: 'ar', href: 'https://x.example/ar' }],
      cssVars: { '--primary': '#ff6600' },
      jsonLd: [{ '@type': 'Product', offers: { priceCurrency: 'USD', price: '10' } }],
    }));
    expect(p.detection.platform).toBe('custom'); // Product schema counts as commerce signal
    expect(p.languages.map(l => l.code).sort()).toEqual(['ar', 'en']);
    expect(p.colors.palette).toContain('#ff6600');
    expect(p.currencies).toEqual([{ code: 'USD', isDefault: true }]);
    expect(p.store.url).toBe('https://x.example/');
  });

  it('zid-detected store: keeps page url when extractor lacks store url', () => {
    const p = buildProfile(makeSignals({
      url: 'https://shop.example/',
      probe: { zid: { storeId: 123 } },
    }));
    expect(p.detection.platform).toBe('zid');
    expect(p.store.url).toBe('https://shop.example/');
  });
});
