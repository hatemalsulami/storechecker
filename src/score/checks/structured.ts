import type { CheckDef, PageSignals, StoreProfile } from '../../types';

const fixed = (ar: string, en: string) => () => ({ ar, en });

function types(s: PageSignals): string[] {
  const out: string[] = [];
  const walk = (n: unknown) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    const t = (n as any)['@type'];
    if (typeof t === 'string') out.push(t);
    if (Array.isArray(t)) out.push(...t.filter((x): x is string => typeof x === 'string'));
    Object.values(n).forEach(walk);
  };
  s.jsonLd.forEach(walk);
  return out;
}

const FAQ_RE = /faq|الأسئلة|اسئلة|أسئلة/i;

function isProductPage(s: PageSignals, p: StoreProfile): boolean {
  const slug = (p.platformExtras as any)?.page?.slug;
  if (slug === 'product') return true;
  return /\/(products?|item|p)\//i.test(s.url);
}

export const structuredChecks: CheckDef[] = [
  {
    id: 'structured.any', group: 'structured', weight: 1,
    run: s => s.jsonLd.length ? { status: 'pass', evidence: `${s.jsonLd.length} JSON-LD block(s)` } : { status: 'fail' },
    fix: fixed('أضف بيانات منظمة JSON-LD للمتجر.', 'Add JSON-LD structured data to the store.'),
  },
  {
    id: 'structured.org', group: 'structured', weight: 2,
    run: s => types(s).some(t => ['Organization', 'Store', 'OnlineStore', 'LocalBusiness'].includes(t))
      ? { status: 'pass' } : { status: 'fail', evidence: 'no Organization/Store schema' },
    fix: fixed('أضف مخطط Organization أو Store باسم المتجر وشعاره.', 'Add an Organization or Store schema with the store name and logo.'),
  },
  {
    id: 'structured.product', group: 'structured', weight: 3,
    run: (s, p) => {
      const productNodes = s.jsonLd.filter(j => JSON.stringify(j).includes('"Product"'));
      if (productNodes.length) {
        const hasOffers = productNodes.some(j => JSON.stringify(j).includes('"offers"'));
        return hasOffers ? { status: 'pass' } : { status: 'warn', evidence: 'Product schema without offers/price' };
      }
      return isProductPage(s, p)
        ? { status: 'fail', evidence: 'product page without Product schema' }
        : { status: 'na', evidence: 'not a product page' };
    },
    fix: fixed('أضف مخطط Product مع السعر والعملة والتوفر لصفحات المنتجات.', 'Add Product schema with price, currency and availability on product pages.'),
  },
  {
    id: 'structured.breadcrumb', group: 'structured', weight: 1,
    run: s => types(s).includes('BreadcrumbList') ? { status: 'pass' } : { status: 'warn' },
    fix: fixed('أضف مخطط BreadcrumbList لمسار التنقل.', 'Add BreadcrumbList schema for navigation breadcrumbs.'),
  },
  {
    id: 'structured.faq', group: 'structured', weight: 1,
    run: s => {
      if (types(s).includes('FAQPage')) return { status: 'pass' };
      const hasFaq = s.anchors.some(a => FAQ_RE.test(a.href) || FAQ_RE.test(a.text));
      return hasFaq ? { status: 'warn', evidence: 'FAQ page exists but has no FAQPage schema' } : { status: 'na' };
    },
    fix: fixed('أضف مخطط FAQPage لصفحة الأسئلة الشائعة.', 'Add FAQPage schema to your FAQ page.'),
  },
];
