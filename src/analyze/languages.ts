import type { PageSignals, StoreProfile } from '../types';

const RTL_LANGS = new Set(['ar', 'he', 'fa', 'ur']);

export function analyzeLanguages(s: PageSignals): StoreProfile['languages'] {
  const codes = new Map<string, { code: string; isRtl?: boolean }>();
  const add = (raw?: string) => {
    if (!raw) return;
    const code = raw.toLowerCase().split('-')[0];
    if (!code || code === 'x') return;
    if (!codes.has(code)) codes.set(code, { code, isRtl: RTL_LANGS.has(code) });
  };
  add(s.htmlLang);
  for (const h of s.hreflangs) add(h.lang);
  return [...codes.values()];
}
