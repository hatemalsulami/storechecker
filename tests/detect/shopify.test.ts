import { describe, it, expect } from 'vitest';
import { detectShopify, extractShopify } from '../../src/detect/shopify';
import { makeSignals } from '../helpers/signals';

const probe = {
  global: {
    shop: 'cool-store.myshopify.com',
    theme: { name: 'Dawn', id: 128755464321, theme_store_id: 887, role: 'main' },
    currency: { active: 'SAR', rate: '1.0' },
    locale: 'ar',
    country: 'SA',
  },
  meta: { page: { pageType: 'home' } },
};

describe('detectShopify', () => {
  it('confidence 1 with window.Shopify present', () => {
    const d = detectShopify(makeSignals({ probe: { shopify: probe } }));
    expect(d?.platform).toBe('shopify');
    expect(d?.confidence).toBe(1);
  });
  it('detects from cdn.shopify.com without probe', () => {
    const d = detectShopify(makeSignals({ scriptSrcs: ['https://cdn.shopify.com/s/files/1/1/t.js'] }));
    expect(d?.platform).toBe('shopify');
    expect(d!.confidence).toBeLessThan(1);
  });
  it('null without signals', () => {
    expect(detectShopify(makeSignals())).toBeNull();
  });
});

describe('extractShopify', () => {
  it('maps shop, theme (named via theme store id), locale, currency', () => {
    const p = extractShopify(probe);
    expect(p.store?.id).toBe('cool-store.myshopify.com');
    expect(p.theme?.name).toBe('Dawn');
    expect(p.theme?.source).toBe('Shopify Theme Store');
    expect(p.languages).toEqual([{ code: 'ar' }]);
    expect(p.currencies).toEqual([{ code: 'SAR', isDefault: true }]);
  });
  it('falls back to raw theme name for unknown theme_store_id', () => {
    const p = extractShopify({ global: { theme: { name: 'my-custom', id: 5, theme_store_id: null } } });
    expect(p.theme?.name).toBe('my-custom');
    expect(p.theme?.source).toBe('Custom / unlisted');
  });
  it('marks unrecognized theme_store_id as unrecognized', () => {
    const p = extractShopify({ global: { theme: { name: 'Ella', id: 7, theme_store_id: 99999 } } });
    expect(p.theme?.name).toBe('Ella');
    expect(p.theme?.source).toBe('Shopify Theme Store (unrecognized id)');
  });
});
