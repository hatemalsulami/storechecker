import { describe, it, expect } from 'vitest';
import { toHex, mapSallaFont, classifySections, buildDesignProfile } from '../../src/design/profile';
import { makeSignals } from '../helpers/signals';
import { buildProfile } from '../../src/analyze/profile';
import { sallaConfig } from '../fixtures/salla-config';

describe('toHex', () => {
  it('converts rgb and passes hex through', () => {
    expect(toHex('rgb(0, 73, 86)')).toBe('#004956');
    expect(toHex('rgba(255, 0, 0, 0.5)')).toBe('#ff0000');
    expect(toHex('#AbC')).toBe('#aabbcc');
    expect(toHex('#004956')).toBe('#004956');
    expect(toHex('transparent')).toBeNull();
  });
});

describe('mapSallaFont', () => {
  it('maps known families and records the source string', () => {
    expect(mapSallaFont('"DIN Next LT Arabic", sans-serif'))
      .toEqual({ value: 'DINNextLTArabic', source: 'mapped', from: '"DIN Next LT Arabic", sans-serif' });
    expect(mapSallaFont('Dubai, sans-serif').value).toBe('Dubai');
    expect(mapSallaFont('-apple-system, BlinkMacSystemFont').value).toBe('Apple');
    expect(mapSallaFont('Amazon Ember Arabic').value).toBe('Amazon-Ember');
    expect(mapSallaFont('Estedad-VF').value).toBe('Estedad');
  });
  it('defaults to DINNextLTArabic when unknown/missing', () => {
    expect(mapSallaFont('Papyrus')).toEqual({ value: 'DINNextLTArabic', source: 'default', from: 'Papyrus' });
    expect(mapSallaFont(undefined).source).toBe('default');
  });
});

describe('classifySections', () => {
  it('maps shopify section types directly with high confidence', () => {
    const out = classifySections({
      rootVars: {}, domSections: [],
      shopifySections: ['slideshow', 'featured-collection', 'video', 'testimonials'],
    });
    expect(out).toEqual([
      { type: 'hero-slider', confidence: 0.9 },
      { type: 'featured-products', confidence: 0.9 },
      { type: 'video', confidence: 0.9 },
      { type: 'testimonials', confidence: 0.9 },
    ]);
  });
  it('classifies dom sections heuristically', () => {
    const base = { hasPrice: false, hasVideo: false, headings: 0, imgs: 0, tag: 'section', textSample: '' };
    const out = classifySections({
      rootVars: {}, shopifySections: [],
      domSections: [
        { ...base, cls: 'hero swiper-container', imgs: 4, nearTop: true },
        { ...base, cls: 'product-grid', hasPrice: true, imgs: 8, headings: 4, nearTop: false },
        { ...base, cls: 'reviews-testimonials', nearTop: false },
        { ...base, cls: '', hasVideo: true, nearTop: false },
      ],
    });
    expect(out.map(x => x.type)).toEqual(['hero-slider', 'featured-products', 'testimonials', 'video']);
    out.forEach(x => expect(x.confidence).toBeLessThan(0.9));
  });
});

describe('buildDesignProfile', () => {
  it('salla source: extracted tokens + theme id/version from assets url', () => {
    const cfg = {
      ...sallaConfig,
      theme: { ...sallaConfig.theme, assets: 'https://cdn.assets.salla.network/themes/581928698/1.197.0/:path' },
    };
    const s = makeSignals({ url: 'https://laverne.com/ar/', probe: { salla: cfg } });
    const d = buildDesignProfile(s, buildProfile(s));
    expect(d.source.platform).toBe('salla');
    expect(d.salla).toEqual({ themeId: '581928698', themeVersion: '1.197.0', instanceId: '632105401' });
    expect(d.tokens.primary).toMatchObject({ value: '#000000', source: 'extracted' });
    expect(d.tokens.isDark).toMatchObject({ value: true, source: 'extracted' });
    expect(d.tokens.isRtl).toMatchObject({ value: true, source: 'extracted' });
  });
  it('generic source: computed styles marked extracted, gaps marked default and listed in unread', () => {
    const s = makeSignals({
      url: 'https://x.example/',
      designRaw: {
        rootVars: {}, shopifySections: [], domSections: [],
        buttonBg: 'rgb(255, 102, 0)', bodyColor: 'rgb(17, 24, 39)',
        bodyBg: 'rgb(255, 255, 255)', buttonRadius: '8px', bodyFont: 'Papyrus',
      },
    });
    const d = buildDesignProfile(s, buildProfile(s));
    expect(d.tokens.primary).toMatchObject({ value: '#ff6600', source: 'extracted' });
    expect(d.tokens.radius).toMatchObject({ value: '8px', source: 'extracted' });
    expect(d.tokens.isDark).toMatchObject({ value: false, source: 'inferred' });
    expect(d.tokens.font.source).toBe('default');
    expect(d.unread).toContain('font');
    expect(d.unread).toContain('isDark');
  });
});
