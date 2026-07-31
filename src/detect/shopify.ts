import type { Detection, Evidence, PageSignals, ProbeData, StoreProfile } from '../types';
import { SHOPIFY_THEMES } from './shopifyThemes';

export function detectShopify(s: PageSignals): Detection | null {
  const evidence: Evidence[] = [];
  const g = s.probe.shopify?.global;
  if (g?.shop) evidence.push({ label: 'Config object', value: `window.Shopify (${g.shop})` });
  else if (s.probe.shopify) evidence.push({ label: 'Config object', value: 'window.Shopify present' });
  if (s.scriptSrcs.some(u => u.includes('cdn.shopify.com')) || s.linkHrefs.some(u => u.includes('cdn.shopify.com')))
    evidence.push({ label: 'Shopify CDN', value: 'assets from cdn.shopify.com' });
  if (s.scriptSrcs.some(u => u.includes('/cdn/shop/')) || s.linkHrefs.some(u => u.includes('/cdn/shop/')))
    evidence.push({ label: 'Shopify paths', value: '/cdn/shop/ asset paths' });
  if (/Shopify\.theme|ShopifyAnalytics/.test(s.inlineScriptSample))
    evidence.push({ label: 'Inline script', value: 'Shopify bootstrap code' });
  if (!evidence.length) return null;
  const confidence = s.probe.shopify ? 1 : Math.min(0.5 + 0.2 * evidence.length, 0.9);
  return { platform: 'shopify', confidence, evidence };
}

export function extractShopify(probe: NonNullable<ProbeData['shopify']>): Partial<StoreProfile> {
  const g: any = probe.global ?? {};
  const theme = g.theme ?? {};
  const storeId: number | null = theme.theme_store_id ?? null;
  const named = storeId != null ? SHOPIFY_THEMES[storeId] : undefined;
  return {
    store: { id: g.shop, url: g.shop ? `https://${g.shop}` : '', country: g.country },
    theme: {
      name: named ?? theme.name,
      id: theme.id != null ? String(theme.id) : undefined,
      source: storeId == null ? 'Custom / unlisted' : (named ? 'Shopify Theme Store' : 'Shopify Theme Store (unrecognized id)'),
    },
    colors: { palette: [] },
    languages: g.locale ? [{ code: g.locale }] : [],
    currencies: g.currency?.active ? [{ code: g.currency.active, isDefault: true }] : [],
    platformExtras: { themeStoreId: storeId, themeRole: theme.role, analyticsMeta: probe.meta ?? undefined },
  };
}
