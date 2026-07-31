import type { TechCategory } from '../types';

export interface TechRule {
  name: string;
  category: TechCategory;
  url?: RegExp;
  inline?: RegExp;
  meta?: RegExp;
  header?: [string, RegExp];
  global?: string;
  tag?: RegExp;          // custom element tag names
}

export const TECH_RULES: TechRule[] = [
  // ---- platforms (complement, never override, the detectors)
  { name: 'Salla', category: 'platform', url: /cdn\.(salla\.sa|assets\.salla\.network)/, global: 'Salla Twilight' },
  { name: 'Shopify', category: 'platform', url: /cdn\.shopify\.com|\/cdn\/shop\//, global: 'Shopify', header: ['x-shopify-stage', /./] },
  { name: 'Zid', category: 'platform', url: /(zid\.store|zid\.sa)\//, global: 'Zid' },
  { name: 'WooCommerce', category: 'platform', url: /plugins\/woocommerce/, meta: /woocommerce/i },
  { name: 'WordPress', category: 'cms', url: /\/wp-(content|includes)\//, meta: /wordpress/i },
  { name: 'Webflow', category: 'cms', url: /assets\.website-files\.com|uploads-ssl\.webflow\.com/, meta: /webflow/i },
  { name: 'Wix', category: 'cms', url: /static\.parastorage\.com|wixstatic\.com/, meta: /wix\.com/i },
  { name: 'Squarespace', category: 'cms', url: /squarespace\.com|sqspcdn\.com/, meta: /squarespace/i },
  { name: 'Drupal', category: 'cms', meta: /drupal/i, header: ['x-drupal-cache', /./] },
  { name: 'Ghost', category: 'cms', meta: /ghost/i },
  { name: 'Magento', category: 'platform', inline: /mage-init|Magento_/, meta: /magento/i },
  { name: 'BigCommerce', category: 'platform', url: /cdn\d*\.bigcommerce\.com/ },
  { name: 'PrestaShop', category: 'platform', inline: /prestashop/i, meta: /prestashop/i },
  { name: 'Odoo', category: 'platform', meta: /odoo/i },

  // ---- frameworks / libraries (global-driven so versions come through)
  { name: 'Next.js', category: 'framework', global: 'Next.js', header: ['x-powered-by', /next\.js/i] },
  { name: 'Nuxt', category: 'framework', global: 'Nuxt' },
  { name: 'React', category: 'ui-framework', global: 'React' },
  { name: 'Vue.js', category: 'ui-framework', global: 'Vue.js' },
  { name: 'Angular', category: 'ui-framework', global: 'Angular' },
  { name: 'AngularJS', category: 'ui-framework', global: 'AngularJS' },
  { name: 'Svelte', category: 'ui-framework', global: 'Svelte' },
  { name: 'Alpine.js', category: 'js-library', global: 'Alpine.js' },
  { name: 'jQuery', category: 'js-library', global: 'jQuery', url: /jquery[.-]/i },
  { name: 'Lodash', category: 'js-library', global: 'Lodash' },
  { name: 'Moment.js', category: 'js-library', global: 'Moment.js' },
  { name: 'Axios', category: 'js-library', global: 'Axios' },
  { name: 'Swiper', category: 'js-library', global: 'Swiper', url: /swiper/i },
  { name: 'GSAP', category: 'js-library', global: 'GSAP' },
  { name: 'Three.js', category: 'js-library', global: 'Three.js' },
  { name: 'Chart.js', category: 'js-library', global: 'Chart.js' },
  { name: 'Bootstrap', category: 'ui-framework', global: 'Bootstrap', url: /bootstrap(\.min)?\.(js|css)/i },
  { name: 'Tailwind CSS', category: 'ui-framework', url: /tailwind/i },
  { name: 'Font Awesome', category: 'fonts', url: /fontawesome|font-awesome/i },
  { name: 'Google Fonts', category: 'fonts', url: /fonts\.(googleapis|gstatic)\.com/ },
  { name: 'Laravel', category: 'framework', header: ['x-powered-by', /laravel/i], inline: /laravel|csrf-token/i },
  { name: 'ASP.NET', category: 'framework', header: ['x-powered-by', /asp\.net/i] },
  { name: 'PHP', category: 'server', header: ['x-powered-by', /php\/?[\d.]*/i] },

  // ---- hosting / cdn / server
  { name: 'Cloudflare', category: 'cdn', header: ['cf-ray', /./] },
  { name: 'Vercel', category: 'hosting', header: ['x-vercel-id', /./] },
  { name: 'Netlify', category: 'hosting', header: ['x-nf-request-id', /./] },
  { name: 'AWS CloudFront', category: 'cdn', header: ['x-amz-cf-id', /./] },
  { name: 'GitHub Pages', category: 'hosting', header: ['x-github-request-id', /./] },
  { name: 'Fly.io', category: 'hosting', header: ['fly-request-id', /./] },
  { name: 'Nginx', category: 'server', header: ['server', /nginx/i] },
  { name: 'Apache', category: 'server', header: ['server', /apache/i] },
  { name: 'LiteSpeed', category: 'server', header: ['server', /litespeed/i] },
  { name: 'Google Cloud', category: 'hosting', header: ['server', /gse|google frontend/i] },
  { name: 'jsDelivr', category: 'cdn', url: /cdn\.jsdelivr\.net/ },
  { name: 'unpkg', category: 'cdn', url: /unpkg\.com/ },
  { name: 'cdnjs', category: 'cdn', url: /cdnjs\.cloudflare\.com/ },

  // ---- analytics / tags / pixels
  { name: 'Google Tag Manager', category: 'tag-manager', url: /googletagmanager\.com\/gtm\.js/, global: 'Google Tag Manager' },
  { name: 'Google Analytics 4', category: 'analytics', url: /googletagmanager\.com\/gtag\/js|google-analytics\.com/, global: 'gtag.js' },
  { name: 'Meta Pixel', category: 'pixel', url: /connect\.facebook\.net/, global: 'Meta Pixel' },
  { name: 'TikTok Pixel', category: 'pixel', url: /analytics\.tiktok\.com/, global: 'TikTok Pixel' },
  { name: 'Snap Pixel', category: 'pixel', url: /sc-static\.net|tr\.snapchat\.com/, global: 'Snap Pixel' },
  { name: 'Twitter Pixel', category: 'pixel', global: 'Twitter Pixel' },
  { name: 'Hotjar', category: 'analytics', url: /static\.hotjar\.com/, global: 'Hotjar' },
  { name: 'Microsoft Clarity', category: 'analytics', url: /clarity\.ms/, global: 'Microsoft Clarity' },
  { name: 'Mixpanel', category: 'analytics', global: 'Mixpanel' },
  { name: 'Amplitude', category: 'analytics', global: 'Amplitude' },
  { name: 'Segment', category: 'analytics', url: /cdn\.segment\.com/, global: 'Segment' },
  { name: 'Snowplow', category: 'analytics', url: /snowplow/i },

  // ---- chat / support
  { name: 'Intercom', category: 'chat', url: /widget\.intercom\.io|js\.intercomcdn\.com/, global: 'Intercom' },
  { name: 'Zendesk', category: 'chat', url: /zdassets\.com|zopim\.com/, global: 'Zendesk' },
  { name: 'Tidio', category: 'chat', url: /code\.tidio\.co/ },
  { name: 'Tawk.to', category: 'chat', url: /embed\.tawk\.to/, global: 'Tawk.to' },
  { name: 'Crisp', category: 'chat', url: /client\.crisp\.chat/, global: 'Crisp' },
  { name: 'HubSpot', category: 'chat', url: /js\.hs-scripts\.com|hs-analytics/ },

  // ---- payments / BNPL (GCC-relevant)
  { name: 'Stripe', category: 'payment', url: /js\.stripe\.com/, global: 'Stripe' },
  { name: 'PayPal', category: 'payment', url: /paypal\.com\/sdk|paypalobjects/, global: 'PayPal' },
  { name: 'Tabby', category: 'bnpl', url: /tabby\.ai/ },
  { name: 'Tamara', category: 'bnpl', url: /tamara\.co/ },
  { name: 'Mada / Apple Pay', category: 'payment', inline: /applepay|ApplePaySession/i },
  { name: 'Moyasar', category: 'payment', url: /moyasar/i },
  { name: 'HyperPay', category: 'payment', url: /hyperpay/i },
  { name: 'Checkout.com', category: 'payment', url: /checkout\.com/ },
  { name: 'Mastercard/Visa 3DS', category: 'payment', url: /3dsecure|acs\./i },

  // ---- marketing / reviews / search / experiments
  { name: 'Klaviyo', category: 'email-marketing', url: /static\.klaviyo\.com/, global: 'Klaviyo' },
  { name: 'Mailchimp', category: 'email-marketing', url: /chimpstatic\.com|list-manage\.com/, global: 'Mailchimp' },
  { name: 'OneSignal', category: 'email-marketing', url: /cdn\.onesignal\.com/, global: 'OneSignal' },
  { name: 'Judge.me', category: 'reviews', url: /judge\.me/ },
  { name: 'Trustpilot', category: 'reviews', url: /trustpilot\.com/ },
  { name: 'Yotpo', category: 'reviews', url: /yotpo\.com/ },
  { name: 'Algolia', category: 'search', url: /algolia(net)?\.(com|io)/ },
  { name: 'Klevu', category: 'search', url: /klevu\.com/ },
  { name: 'Optimizely', category: 'ab-testing', url: /optimizely\.com/, global: 'Optimizely' },
  { name: 'VWO', category: 'ab-testing', url: /visualwebsiteoptimizer\.com/, global: 'VWO' },
  { name: 'Sentry', category: 'error-tracking', url: /browser\.sentry-cdn\.com|sentry\.io/, global: 'Sentry' },
  { name: 'Bugsnag', category: 'error-tracking', url: /bugsnag/i },
  { name: 'Cookiebot', category: 'consent', url: /cookiebot\.com/ },
  { name: 'OneTrust', category: 'consent', url: /onetrust|cookielaw\.org/ },

  // ---- media / maps / security
  { name: 'YouTube', category: 'video', url: /youtube\.com|ytimg\.com/ },
  { name: 'Vimeo', category: 'video', url: /vimeo\.com|vimeocdn/ },
  { name: 'Cloudinary', category: 'cdn', url: /res\.cloudinary\.com/ },
  { name: 'Google Maps', category: 'maps', url: /maps\.google(apis)?\.com/, global: 'Google Maps' },
  { name: 'Mapbox', category: 'maps', url: /api\.mapbox\.com/, global: 'Mapbox GL' },
  { name: 'Leaflet', category: 'maps', global: 'Leaflet' },
  { name: 'reCAPTCHA', category: 'security', url: /google\.com\/recaptcha|gstatic\.com\/recaptcha/, global: 'reCAPTCHA' },
  { name: 'Cloudflare Turnstile', category: 'security', url: /challenges\.cloudflare\.com/, global: 'Cloudflare Turnstile' },
  { name: 'HSTS', category: 'security', header: ['strict-transport-security', /./] },
  { name: 'Content Security Policy', category: 'security', header: ['content-security-policy', /./] },
];

export const CATEGORY_ORDER: TechCategory[] = [
  'platform', 'cms', 'framework', 'ui-framework', 'js-library',
  'hosting', 'cdn', 'server', 'tag-manager', 'analytics', 'pixel',
  'ab-testing', 'error-tracking', 'chat', 'payment', 'bnpl', 'shipping',
  'reviews', 'search', 'email-marketing', 'consent', 'fonts', 'video',
  'maps', 'security', 'other',
];
