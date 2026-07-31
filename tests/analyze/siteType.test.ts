import { describe, it, expect } from 'vitest';
import { detectSiteType } from '../../src/analyze/siteType';
import { makeSignals } from '../helpers/signals';

describe('detectSiteType', () => {
  it('a known commerce platform is always a store', () => {
    expect(detectSiteType(makeSignals(), 'salla')).toBe('store');
    expect(detectSiteType(makeSignals(), 'shopify')).toBe('store');
  });
  it('two or more commerce signals make an unknown platform a store', () => {
    const s = makeSignals({
      title: 'متجر',
      anchors: [{ href: '/cart', text: 'السلة' }],
      jsonLd: [{ '@type': 'Product', name: 'x' }],
    });
    expect(detectSiteType(s, 'unknown')).toBe('store');
  });
  it('a content site with no commerce signals is a website', () => {
    const s = makeSignals({ title: 'مدونة', anchors: [{ href: '/about', text: 'من نحن' }] });
    expect(detectSiteType(s, 'wordpress')).toBe('website');
  });
  it('a page with no usable signals is unknown', () => {
    expect(detectSiteType(makeSignals(), 'unknown')).toBe('unknown');
  });
  it('one weak signal alone is not enough', () => {
    const s = makeSignals({ title: 'x', anchors: [{ href: '/cart', text: 'cart' }] });
    expect(detectSiteType(s, 'wordpress')).toBe('website');
  });
});
