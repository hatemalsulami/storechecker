import type { Detection, Evidence, PageSignals, StoreProfile } from '../types';

const SALLA_CDN = /cdn\.(salla\.sa|assets\.salla\.network|salla\.network|files\.salla\.network)/;

export function detectSalla(s: PageSignals): Detection | null {
  const evidence: Evidence[] = [];
  if (s.probe.salla) evidence.push({ label: 'Config object', value: 'window.Salla.config.all() readable' });
  if (s.scriptSrcs.some(u => SALLA_CDN.test(u)) || s.linkHrefs.some(u => SALLA_CDN.test(u)))
    evidence.push({ label: 'Salla CDN', value: 'assets served from Salla CDN' });
  const sallaTags = s.tagNames.filter(t => t.startsWith('salla-'));
  if (sallaTags.length) evidence.push({ label: 'Twilight components', value: sallaTags.slice(0, 5).join(', ') });
  if (/salla\.config|twilight/i.test(s.inlineScriptSample))
    evidence.push({ label: 'Inline script', value: 'Salla/Twilight bootstrap code' });
  if (!evidence.length) return null;
  const confidence = s.probe.salla ? 1 : Math.min(0.5 + 0.2 * evidence.length, 0.9);
  return { platform: 'salla', confidence, evidence };
}

function stripHtml(html?: string): string | undefined {
  return html ? html.replace(/<[^>]*>/g, '').trim() || undefined : undefined;
}

export function extractSalla(cfg: Record<string, any>): Partial<StoreProfile> {
  const store = cfg.store ?? {};
  const theme = cfg.theme ?? {};
  const color = theme.color ?? {};
  return {
    store: {
      name: store.name, id: store.id, url: store.url ?? '',
      country: store.country, description: stripHtml(store.description),
      social: store.social, contacts: store.contacts,
      apps: store.apps ? { ios: store.apps.appstore, android: store.apps.googleplay } : undefined,
    },
    theme: {
      name: theme.name, version: theme.twilight?.version,
      isRtl: theme.is_rtl, source: 'Salla (Twilight)',
    },
    colors: {
      primary: color.primary, text: color.text, isDark: color.is_dark,
      palette: [color.primary, color.text].filter(Boolean) as string[],
    },
    languages: Object.values(cfg.languages ?? {}).map((l: any) => ({
      code: l.code, name: l.name, isRtl: !!l.is_rtl,
    })),
    currencies: Object.values(cfg.currencies ?? {}).map((c: any) => ({
      code: c.code, symbol: c.symbol, isDefault: c.amount === 1,
    })),
    platformExtras: {
      features: store.features, username: store.username,
      meta: store.meta, page: cfg.page,
    },
  };
}
