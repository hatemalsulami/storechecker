import { describe, it, expect } from 'vitest';
import { detectSalla, extractSalla } from '../../src/detect/salla';
import { makeSignals } from '../helpers/signals';
import { sallaConfig } from '../fixtures/salla-config';

describe('detectSalla', () => {
  it('returns confidence 1 when probe config exists', () => {
    const d = detectSalla(makeSignals({ probe: { salla: sallaConfig } }));
    expect(d?.platform).toBe('salla');
    expect(d?.confidence).toBe(1);
    expect(d?.evidence.length).toBeGreaterThan(0);
  });
  it('detects from CDN + custom elements without probe', () => {
    const d = detectSalla(makeSignals({
      scriptSrcs: ['https://cdn.assets.salla.network/themes/x/app.js'],
      tagNames: ['salla-button'],
    }));
    expect(d?.platform).toBe('salla');
    expect(d!.confidence).toBeGreaterThanOrEqual(0.7);
    expect(d!.confidence).toBeLessThan(1);
  });
  it('returns null with no salla signals', () => {
    expect(detectSalla(makeSignals())).toBeNull();
  });
});

describe('extractSalla', () => {
  it('maps store, theme, colors, languages, currencies', () => {
    const p = extractSalla(sallaConfig);
    expect(p.store?.name).toBe('لافيرن - Official website');
    expect(p.store?.description).toBe('لافيرن .. ان تكون مختلفاً'); // html stripped
    expect(p.theme?.version).toBe('2.14.522');
    expect(p.theme?.isRtl).toBe(true);
    expect(p.colors?.primary).toBe('#000000');
    expect(p.colors?.isDark).toBe(true);
    expect(p.languages).toEqual([
      { code: 'ar', name: 'العربية', isRtl: true },
      { code: 'en', name: 'English', isRtl: false },
    ]);
    expect(p.currencies).toContainEqual({ code: 'SAR', symbol: 'ر.س', isDefault: true });
    expect(p.currencies).toContainEqual({ code: 'USD', symbol: '$', isDefault: false });
  });
  it('survives empty config', () => {
    const p = extractSalla({});
    expect(p.languages).toEqual([]);
    expect(p.currencies).toEqual([]);
  });
});
