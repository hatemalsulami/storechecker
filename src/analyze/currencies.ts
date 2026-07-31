import type { PageSignals, StoreProfile } from '../types';

export function analyzeCurrencies(s: PageSignals): StoreProfile['currencies'] {
  const found = new Set<string>();
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (k === 'priceCurrency' && typeof v === 'string' && /^[A-Z]{3}$/.test(v)) found.add(v);
      else walk(v);
    }
  };
  s.jsonLd.forEach(walk);
  return [...found].map((code, i) => ({ code, isDefault: i === 0 }));
}
