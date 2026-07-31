import type { PageSignals, StoreProfile } from '../types';
import { resolveDetection } from '../detect/resolve';
import { extractSalla } from '../detect/salla';
import { extractShopify } from '../detect/shopify';
import { extractZid } from '../detect/zid';
import { analyzeColors } from './colors';
import { analyzeLanguages } from './languages';
import { analyzeCurrencies } from './currencies';
import { analyzeTech } from './tech';
import { detectSiteType } from './siteType';

export function buildProfile(s: PageSignals): StoreProfile {
  const detection = resolveDetection(s);

  let extra: Partial<StoreProfile> = {};
  if (detection.platform === 'salla' && s.probe.salla) extra = extractSalla(s.probe.salla);
  else if (detection.platform === 'shopify' && s.probe.shopify) extra = extractShopify(s.probe.shopify);
  else if (detection.platform === 'zid' && s.probe.zid) extra = extractZid(s.probe.zid);

  const domColors = analyzeColors(s);
  const domLangs = analyzeLanguages(s);
  const domCurrencies = analyzeCurrencies(s);

  return {
    detection,
    siteType: detectSiteType(s, detection.platform),
    store: {
      name: s.metas['og:site_name'],
      description: s.metas['description'],
      ...stripUndefined(extra.store ?? {}),
      url: extra.store?.url || s.url,
    },
    theme: extra.theme,
    colors: (extra.colors?.palette?.length ? extra.colors : domColors) as StoreProfile['colors'],
    languages: extra.languages?.length ? extra.languages : domLangs,
    currencies: extra.currencies?.length ? extra.currencies : domCurrencies,
    tech: analyzeTech(s),
    platformExtras: extra.platformExtras,
  };
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}
