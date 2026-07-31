import { describe, it, expect } from 'vitest';
import { readPlatformGlobals, readStack } from '../src/probe';
import { sallaConfig } from './fixtures/salla-config';

describe('readPlatformGlobals', () => {
  it('reads Salla config via config.all()', () => {
    const d = readPlatformGlobals({ Salla: { config: { all: () => sallaConfig } } });
    expect(d.salla).toEqual(sallaConfig);
  });
  it('reads Shopify globals', () => {
    const d = readPlatformGlobals({ Shopify: { shop: 'x.myshopify.com', theme: { id: 1 } } });
    expect(d.shopify?.global?.shop).toBe('x.myshopify.com');
  });
  it('nulls for absent platforms and survives throwing getters', () => {
    const trap = new Proxy({}, { get() { throw new Error('boom'); } });
    const d = readPlatformGlobals(trap);
    expect(d.salla).toBeNull();
    expect(d.shopify).toBeNull();
    expect(d.zid).toBeNull();
  });
});

describe('readStack', () => {
  it('collects globals and versions, skipping absent ones', () => {
    const s = readStack({ jQuery: { fn: { jquery: '3.6.0' } }, fbq: () => {}, Swiper: {} });
    expect(s.globals).toContain('jQuery');
    expect(s.globals).toContain('Meta Pixel');
    expect(s.globals).toContain('Swiper');
    expect(s.versions.jQuery).toBe('3.6.0');
    expect(s.globals).not.toContain('React');
  });
  it('a throwing global does not stop the sweep', () => {
    const win: any = { Swiper: {} };
    Object.defineProperty(win, 'jQuery', { get() { throw new Error('boom'); } });
    expect(readStack(win).globals).toContain('Swiper');
  });
  it('readPlatformGlobals attaches the stack', () => {
    expect(readPlatformGlobals({ Shopify: { shop: 'x' } }).stack?.globals).toContain('Shopify');
  });
});
