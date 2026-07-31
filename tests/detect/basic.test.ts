import { describe, it, expect } from 'vitest';
import { resolveDetection } from '../../src/detect/resolve';
import { makeSignals } from '../helpers/signals';

const cases: [string, Parameters<typeof makeSignals>[0], string][] = [
  ['wordpress via generator', { metas: { generator: 'WordPress 6.5' } }, 'wordpress'],
  ['woocommerce via wp + woo assets', {
    metas: { generator: 'WooCommerce 8.0' },
    scriptSrcs: ['/wp-content/plugins/woocommerce/assets/js/cart.js'],
  }, 'woocommerce'],
  ['webflow via data-wf-site', { htmlAttrs: { 'data-wf-site': 'abc123' } }, 'webflow'],
  ['wix via static.parastorage.com', { scriptSrcs: ['https://static.parastorage.com/x.js'] }, 'wix'],
  ['squarespace via generator', { metas: { generator: 'Squarespace' } }, 'squarespace'],
  ['magento via mage-init', { inlineScriptSample: 'data-mage-init Magento_Theme' }, 'magento'],
  ['opencart via route anchors', { anchors: [{ href: 'index.php?route=product/category', text: 'x' }] }, 'opencart'],
  ['bigcommerce via cdn11', { scriptSrcs: ['https://cdn11.bigcommerce.com/s-1/x.js'] }, 'bigcommerce'],
];

describe('basic detectors via resolveDetection', () => {
  for (const [name, partial, expected] of cases) {
    it(name, () => {
      expect(resolveDetection(makeSignals(partial)).platform).toBe(expected);
    });
  }
});
