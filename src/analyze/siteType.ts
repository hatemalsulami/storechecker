import type { PageSignals, Platform, StoreProfile } from '../types';

// Platforms whose detection alone is proof enough that the page is a store —
// no need to re-derive commerce signals from the DOM.
export const COMMERCE_PLATFORMS: Platform[] = [
  'salla', 'shopify', 'zid', 'woocommerce', 'magento', 'opencart', 'bigcommerce', 'custom',
];

const CART_CHECKOUT_RE = /\/(cart|checkout)\b/i;
const ADD_TO_CART_RE = /add[-_]?to[-_]?cart|add[-_]?to[-_]?bag|buy[-_]?button/i;
const PRICE_RE = /\d[\d,.]*\s*(ر\.?\s?س\.?|ريال|sar|usd|aed|kwd|bhd|qar|omr|egp|\$|€|£|﷼)/i;

function hasProductJsonLd(jsonLd: unknown[]): boolean {
  return jsonLd.some(entry => {
    if (!entry || typeof entry !== 'object') return false;
    const type = (entry as Record<string, unknown>)['@type'];
    if (typeof type === 'string') return type === 'Product';
    if (Array.isArray(type)) return type.includes('Product');
    return false;
  });
}

function hasCurrencySignal(jsonLd: unknown[]): boolean {
  let found = false;
  const walk = (node: unknown) => {
    if (found || !node || typeof node !== 'object') return;
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (k === 'priceCurrency' && typeof v === 'string' && /^[A-Z]{3}$/.test(v)) { found = true; return; }
      walk(v);
    }
  };
  jsonLd.forEach(walk);
  return found;
}

export function detectSiteType(s: PageSignals, platform: Platform): StoreProfile['siteType'] {
  if (COMMERCE_PLATFORMS.includes(platform)) return 'store';

  const signals = [
    s.anchors.some(a => CART_CHECKOUT_RE.test(a.href)),
    hasProductJsonLd(s.jsonLd),
    s.tagNames.some(t => ADD_TO_CART_RE.test(t)) || ADD_TO_CART_RE.test(s.inlineScriptSample),
    PRICE_RE.test(s.bodyText),
    hasCurrencySignal(s.jsonLd),
  ];
  const commerceSignalCount = signals.filter(Boolean).length;
  if (commerceSignalCount >= 2) return 'store';

  const hasUsableSignals = !!s.title || s.anchors.length > 0;
  return hasUsableSignals ? 'website' : 'unknown';
}
