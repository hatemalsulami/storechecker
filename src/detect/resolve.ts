import type { Detection, PageSignals, Platform } from '../types';
import { detectSalla } from './salla';
import { detectShopify } from './shopify';
import { detectZid } from './zid';
import { basicDetectors } from './basic';

const PRIORITY: Platform[] = [
  'salla', 'shopify', 'zid', 'woocommerce', 'wordpress', 'webflow', 'wix',
  'squarespace', 'magento', 'opencart', 'bigcommerce', 'custom', 'unknown',
];

function hasCommerceSignals(s: PageSignals): boolean {
  const productLd = s.jsonLd.some(j => JSON.stringify(j).includes('"Product"'));
  const cartLink = s.anchors.some(a => /\/(cart|checkout)\b/i.test(a.href));
  return productLd || cartLink;
}

export function resolveDetection(s: PageSignals): Detection {
  const detectors = [detectSalla, detectShopify, detectZid, ...basicDetectors];
  const results = detectors.map(d => d(s)).filter((r): r is Detection => r !== null);
  if (!results.length) {
    return hasCommerceSignals(s)
      ? { platform: 'custom', confidence: 0.4, evidence: [{ label: 'Commerce signals', value: 'Product schema or cart links, no known platform' }] }
      : { platform: 'unknown', confidence: 0, evidence: [] };
  }
  results.sort((a, b) =>
    b.confidence - a.confidence ||
    PRIORITY.indexOf(a.platform) - PRIORITY.indexOf(b.platform));
  return results[0];
}
