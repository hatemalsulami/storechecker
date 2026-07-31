import type { Detection, PageSignals } from '../types';

type Rule = {
  platform: Detection['platform'];
  test: (s: PageSignals) => string | null; // evidence value or null
};

const gen = (s: PageSignals) => (s.metas['generator'] || '');
const anySrc = (s: PageSignals, re: RegExp) =>
  s.scriptSrcs.some(u => re.test(u)) || s.linkHrefs.some(u => re.test(u));

const rules: Rule[] = [
  {
    platform: 'woocommerce',
    test: s => /woocommerce/i.test(gen(s)) || anySrc(s, /wp-content\/plugins\/woocommerce/)
      ? 'WooCommerce assets / generator tag' : null,
  },
  {
    platform: 'wordpress',
    test: s => /wordpress/i.test(gen(s)) || anySrc(s, /\/wp-(content|includes)\//)
      ? 'WordPress generator tag / wp-content assets' : null,
  },
  {
    platform: 'webflow',
    test: s => s.htmlAttrs['data-wf-site'] ? `data-wf-site="${s.htmlAttrs['data-wf-site']}"`
      : /webflow/i.test(gen(s)) ? 'Webflow generator tag' : null,
  },
  {
    platform: 'wix',
    test: s => anySrc(s, /static\.parastorage\.com|wixstatic\.com/) || /wix\.com/i.test(gen(s))
      ? 'Wix asset domains / generator tag' : null,
  },
  {
    platform: 'squarespace',
    test: s => /squarespace/i.test(gen(s)) || anySrc(s, /squarespace\.com|sqspcdn\.com/)
      ? 'Squarespace generator tag / assets' : null,
  },
  {
    platform: 'magento',
    test: s => /magento/i.test(gen(s)) || /mage-init|Magento_/i.test(s.inlineScriptSample)
      ? 'Magento generator / mage-init markers' : null,
  },
  {
    platform: 'opencart',
    test: s => s.anchors.some(a => a.href.includes('index.php?route='))
      ? 'OpenCart route URLs' : null,
  },
  {
    platform: 'bigcommerce',
    test: s => anySrc(s, /cdn\d*\.bigcommerce\.com/) ? 'BigCommerce CDN assets' : null,
  },
];

export const basicDetectors = rules.map(r => (s: PageSignals): Detection | null => {
  const ev = r.test(s);
  return ev ? { platform: r.platform, confidence: 0.7, evidence: [{ label: 'Fingerprint', value: ev }] } : null;
});
