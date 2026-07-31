import type { ProbeData, ProbeStack } from './types';

/** name -> (win) => true | version string. Every accessor is called inside its own try/catch. */
const GLOBAL_PROBES: [string, (w: any) => unknown][] = [
  ['jQuery', w => w.jQuery?.fn?.jquery ?? !!w.jQuery],
  ['AngularJS', w => w.angular?.version?.full ?? !!w.angular],
  ['Angular', w => !!w.ng?.probe || (typeof document !== 'undefined' && !!document.querySelector('[ng-version]'))],
  ['Vue.js', w => w.Vue?.version ?? (!!w.Vue || !!w.__VUE__)],
  ['React', w => !!w.React?.version ? w.React.version : (!!w.__REACT_DEVTOOLS_GLOBAL_HOOK__ || (typeof document !== 'undefined' && !!document.querySelector('[data-reactroot],#__next')))],
  ['Next.js', w => w.__NEXT_DATA__?.buildId ? true : !!w.next],
  ['Nuxt', w => !!w.__NUXT__ || !!w.$nuxt],
  ['Svelte', w => !!w.__svelte || (typeof document !== 'undefined' && !!document.querySelector('[class*="svelte-"]'))],
  ['Alpine.js', w => w.Alpine?.version ?? !!w.Alpine],
  ['Ember.js', w => w.Ember?.VERSION ?? !!w.Ember],
  ['Backbone.js', w => w.Backbone?.VERSION ?? !!w.Backbone],
  ['Lodash', w => w._?.VERSION ?? undefined],
  ['Moment.js', w => w.moment?.version ?? !!w.moment],
  ['Axios', w => !!w.axios],
  ['Swiper', w => !!w.Swiper],
  ['GSAP', w => w.gsap?.version ?? !!w.gsap],
  ['Three.js', w => w.THREE?.REVISION ?? !!w.THREE],
  ['Chart.js', w => w.Chart?.version ?? !!w.Chart],
  ['Leaflet', w => w.L?.version ?? !!w.L?.map],
  ['Mapbox GL', w => w.mapboxgl?.version ?? !!w.mapboxgl],
  ['Google Maps', w => !!w.google?.maps],
  ['Google Tag Manager', w => !!w.google_tag_manager || !!w.dataLayer],
  ['gtag.js', w => !!w.gtag],
  ['Meta Pixel', w => !!w.fbq],
  ['TikTok Pixel', w => !!w.ttq],
  ['Snap Pixel', w => !!w.snaptr],
  ['Twitter Pixel', w => !!w.twq],
  ['Hotjar', w => !!w.hj],
  ['Microsoft Clarity', w => !!w.clarity],
  ['Mixpanel', w => !!w.mixpanel],
  ['Amplitude', w => !!w.amplitude],
  ['Segment', w => !!w.analytics?.track],
  ['Sentry', w => !!w.Sentry],
  ['Stripe', w => !!w.Stripe],
  ['PayPal', w => !!w.paypal],
  ['Intercom', w => !!w.Intercom],
  ['Zendesk', w => !!w.zE],
  ['Tawk.to', w => !!w.Tawk_API],
  ['Crisp', w => !!w.$crisp],
  ['Klaviyo', w => !!w.klaviyo || !!w._learnq],
  ['Mailchimp', w => !!w.mcjs || !!w.dojoConfig?.mc],
  ['OneSignal', w => !!w.OneSignal],
  ['Optimizely', w => !!w.optimizely],
  ['VWO', w => !!w.VWO || !!w._vwo_code],
  ['Cloudflare Turnstile', w => !!w.turnstile],
  ['reCAPTCHA', w => !!w.grecaptcha],
  ['Bootstrap', w => w.bootstrap?.Tooltip?.VERSION ?? !!w.bootstrap],
  ['Tailwind (runtime)', w => !!w.tailwind],
  ['Salla Twilight', w => !!w.Salla],
  ['Shopify', w => !!w.Shopify],
  ['Zid', w => !!w.zid || !!w.zid_store_id],
];

export function readStack(win: any): ProbeStack {
  const globals: string[] = [];
  const versions: Record<string, string> = {};
  for (const [name, probe] of GLOBAL_PROBES) {
    try {
      const v = probe(win);
      if (!v) continue;
      globals.push(name);
      if (typeof v === 'string' && v.length < 24) versions[name] = v;
    } catch { /* one bad global never stops the sweep */ }
  }
  return { globals, versions };
}

export function readPlatformGlobals(win: any): ProbeData {
  const data: ProbeData = {};
  try { data.salla = win.Salla?.config?.all?.() ?? null; } catch { data.salla = null; }
  try {
    const S = win.Shopify;
    data.shopify = S ? {
      global: { shop: S.shop, theme: S.theme, currency: S.currency, locale: S.locale, country: S.country },
      meta: win.ShopifyAnalytics?.meta ?? null,
    } : null;
  } catch { data.shopify = null; }
  try {
    const zid: Record<string, any> = {};
    if (win.zid_store_id != null) zid.storeId = win.zid_store_id;
    if (win.store_id != null && win.zid) zid.storeId = zid.storeId ?? win.store_id;
    if (win.__NUXT__?.state?.storeSettings) zid.store = win.__NUXT__.state.storeSettings;
    data.zid = Object.keys(zid).length ? zid : null;
  } catch { data.zid = null; }
  try { data.stack = readStack(win); } catch { data.stack = null; }
  return data;
}

try {
  const data = readPlatformGlobals(window as any);
  document.dispatchEvent(new CustomEvent('storechecker:probe', { detail: JSON.stringify(data) }));
} catch { /* absolute silence in the page */ }
