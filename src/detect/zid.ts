import type { Detection, Evidence, PageSignals, StoreProfile } from '../types';

const ZID_ASSET = /(\.|\/\/)(zid\.store|zid\.sa)\//;

export function detectZid(s: PageSignals): Detection | null {
  const evidence: Evidence[] = [];
  if (s.probe.zid && Object.keys(s.probe.zid).length)
    evidence.push({ label: 'Config object', value: 'Zid page globals readable' });
  if (s.scriptSrcs.some(u => ZID_ASSET.test(u)) || s.linkHrefs.some(u => ZID_ASSET.test(u)))
    evidence.push({ label: 'Zid CDN', value: 'assets from zid.store / zid.sa' });
  if (/api\.zid\.sa/.test(s.inlineScriptSample))
    evidence.push({ label: 'Zid API', value: 'api.zid.sa referenced in page scripts' });
  if (!evidence.length) return null;
  const confidence = s.probe.zid && Object.keys(s.probe.zid).length ? 1 : Math.min(0.5 + 0.2 * evidence.length, 0.9);
  return { platform: 'zid', confidence, evidence };
}

// Zid exposes less than Salla/Shopify: map what exists, never guess.
export function extractZid(probe: Record<string, any>): Partial<StoreProfile> {
  const store = probe.store ?? {};
  return {
    store: {
      name: store.name ?? probe.storeName,
      id: probe.storeId ?? store.id,
      url: store.url ?? '',
    },
    colors: { palette: [] },
    languages: [],
    currencies: store.currency ? [{ code: store.currency, isDefault: true }] : [],
    platformExtras: { raw: probe },
  };
}
