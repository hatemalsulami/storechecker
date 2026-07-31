import { describe, it, expect } from 'vitest';
import { claudeCodePrompt, designProfileJson, SECTION_TARGETS } from '../../src/design/export';
import type { DesignProfile } from '../../src/design/profile';

const base: DesignProfile = {
  source: { url: 'https://x.example/', platform: 'shopify', confidence: 1 },
  tokens: {
    primary: { value: '#ff6600', source: 'extracted' },
    text: { value: '#111111', source: 'extracted' },
    background: { value: '#ffffff', source: 'extracted' },
    isDark: { value: false, source: 'inferred', from: 'background #ffffff' },
    font: { value: 'DINNextLTArabic', source: 'default', from: 'Papyrus' },
    radius: { value: '8px', source: 'extracted' },
    isRtl: { value: true, source: 'extracted' },
  },
  layout: { sections: [{ type: 'hero-slider', confidence: 0.7 }, { type: 'featured-products', confidence: 0.9 }] },
  unread: ['isDark', 'font'],
};

describe('designProfileJson', () => {
  it('is valid pretty JSON of the profile', () => {
    expect(JSON.parse(designProfileJson(base))).toEqual(base);
  });
});

describe('claudeCodePrompt — non-salla source', () => {
  const out = claudeCodePrompt(base);
  it('contains the :root block with twig vars and captured radius', () => {
    expect(out).toContain("--font-main: '{{theme.font.name}}'");
    expect(out).toContain('--color-primary: {{ theme.color.primary }}');
    expect(out).toContain('--radius-base: 8px');
  });
  it('lists literal values separately and maps sections to salla targets', () => {
    expect(out).toContain('#ff6600');
    expect(out).toContain('component-photos-slider');
    expect(out).toContain('component-featured-products');
    expect(out).toContain('twilight.json');
  });
  it('carries the non-negotiable rules and the unread list', () => {
    expect(out).toMatch(/Nothing from the source store/i);
    expect(out).toContain('isDark');
    expect(out).toContain('font');
  });
});

describe('claudeCodePrompt — salla source', () => {
  it('outputs an install plan, no code', () => {
    const salla: DesignProfile = {
      ...base,
      source: { ...base.source, platform: 'salla' },
      salla: { themeId: '581928698', themeVersion: '1.197.0', instanceId: '632105401' },
    };
    const out = claudeCodePrompt(salla);
    expect(out).toContain('581928698');
    expect(out).toContain('1.197.0');
    expect(out).toMatch(/instance id/i);
    expect(out).not.toContain(':root');
  });
});

describe('SECTION_TARGETS', () => {
  it('covers every classifier type', () => {
    for (const t of ['hero-slider', 'quick-links', 'featured-products', 'testimonials', 'square-photos', 'store-features', 'video'])
      expect(SECTION_TARGETS[t], t).toBeTruthy();
  });
});
