import { describe, it, expect } from 'vitest';
import { makeSignals } from './helpers/signals';

describe('makeSignals', () => {
  it('builds a complete default PageSignals', () => {
    const s = makeSignals();
    expect(s.url).toBe('https://example.com/');
    expect(s.fetched.robots).toBeNull();
  });
  it('applies overrides', () => {
    expect(makeSignals({ title: 'x' }).title).toBe('x');
  });
});
