import type { PageSignals, DesignRaw, DomSectionRaw } from './types';

const SALLA_VARS = ['--color-primary', '--color-primary-dark', '--color-primary-light',
  '--color-primary-reverse', '--font-main'];
const PRICE_RE = /\d+[.,]?\d*\s*(ر\.س|ريال|SAR|AED|KWD|USD|\$|€)/;

export function collectDesignRaw(doc: Document): DesignRaw {
  const win = doc.defaultView;
  const g = (el: Element | null, prop: string): string | undefined => {
    if (!el || !win?.getComputedStyle) return undefined;
    try { const v = win.getComputedStyle(el).getPropertyValue(prop).trim(); return v || undefined; }
    catch { return undefined; }
  };
  const root = doc.documentElement;
  const body = doc.body;
  const btn = doc.querySelector('[name="add"],button[type="submit"],[class*="add-to-cart"],[class*="btn-primary"],.btn,button');
  const h = doc.querySelector('h1,h2');

  const rootVars: Record<string, string> = {};
  for (const k of SALLA_VARS) { const v = g(root, k); if (v) rootVars[k] = v; }

  const shopifySections = Array.from(doc.querySelectorAll('[id^="shopify-section"]'))
    .map(e => (e as HTMLElement).dataset.sectionType || e.id.replace('shopify-section-', ''))
    .filter(Boolean);

  const nodes = Array.from(doc.querySelectorAll('main > *, main section, body > section'));
  const seen = new Set<Element>();
  const domSections: DomSectionRaw[] = [];
  for (const e of nodes) {
    if (seen.has(e) || domSections.length >= 30) continue;
    seen.add(e);
    domSections.push({
      tag: e.tagName.toLowerCase(),
      cls: (e.className || '').toString().slice(0, 80),
      imgs: e.querySelectorAll('img').length,
      headings: e.querySelectorAll('h1,h2,h3').length,
      hasPrice: PRICE_RE.test((e.textContent || '').slice(0, 2000)),
      hasVideo: !!e.querySelector('video,iframe[src*="youtube"],iframe[src*="vimeo"]'),
      nearTop: domSections.length < 3,
      textSample: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
    });
  }

  return {
    bodyFont: g(body, 'font-family'), baseSize: g(body, 'font-size'),
    bodyColor: g(body, 'color'), bodyBg: g(body, 'background-color'),
    headingFont: g(h, 'font-family'), headingWeight: g(h, 'font-weight'),
    buttonBg: g(btn, 'background-color'), buttonColor: g(btn, 'color'),
    buttonRadius: g(btn, 'border-radius'),
    rootVars, shopifySections, domSections,
  };
}

export function collectSignals(doc: Document, url: string): PageSignals {
  const html = doc.documentElement;
  const htmlAttrs: Record<string, string> = {};
  for (const a of Array.from(html.attributes)) htmlAttrs[a.name] = a.value;

  const metas: Record<string, string> = {};
  doc.querySelectorAll('meta').forEach(m => {
    const k = (m.getAttribute('name') || m.getAttribute('property') || '').toLowerCase();
    const v = m.getAttribute('content');
    if (k && v) metas[k] = v;
  });

  const jsonLd: unknown[] = [];
  doc.querySelectorAll('script[type="application/ld+json"]').forEach(s => {
    try { jsonLd.push(JSON.parse(s.textContent || '')); } catch { /* malformed — skip */ }
  });

  const scriptSrcs = Array.from(doc.querySelectorAll('script[src]'))
    .map(s => s.getAttribute('src') || '').filter(Boolean);

  const inlineScriptSample = Array.from(doc.querySelectorAll('script:not([src])'))
    .map(s => s.textContent || '').join('\n').slice(0, 20_000);

  const linkHrefs: string[] = [];
  const hreflangs: { lang: string; href: string }[] = [];
  doc.querySelectorAll('link[href]').forEach(l => {
    const rel = (l.getAttribute('rel') || '').toLowerCase();
    const href = l.getAttribute('href') || '';
    linkHrefs.push(`${rel}|${href}`);
    const hl = l.getAttribute('hreflang');
    if (rel === 'alternate' && hl) hreflangs.push({ lang: hl, href });
  });

  const headings = Array.from(doc.querySelectorAll('h1,h2,h3,h4,h5,h6'))
    .map(h => Number(h.tagName[1]));

  const imgs = Array.from(doc.querySelectorAll('img'));
  const images = {
    total: imgs.length,
    withAlt: imgs.filter(i => (i.getAttribute('alt') || '').trim().length > 0).length,
  };

  const anchors = Array.from(doc.querySelectorAll('a[href]')).slice(0, 500)
    .map(a => ({ href: a.getAttribute('href') || '', text: (a.textContent || '').trim().slice(0, 80) }));

  const tagNames = Array.from(new Set(
    Array.from(doc.querySelectorAll('*')).map(e => e.tagName.toLowerCase()).filter(t => t.includes('-'))
  ));

  return {
    url,
    https: url.startsWith('https:'),
    htmlLang: html.getAttribute('lang') || undefined,
    htmlDir: html.getAttribute('dir') || undefined,
    htmlAttrs,
    title: doc.querySelector('title')?.textContent?.trim() || undefined,
    metas,
    scriptSrcs,
    linkHrefs,
    hreflangs,
    inlineScriptSample,
    jsonLd,
    headings,
    images,
    anchors,
    bodyText: (doc.body?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 5_000),
    tagNames,
    cssVars: collectCssVars(doc),
    computedColors: collectComputedColors(doc),
    probe: {},
    fetched: { robots: null, sitemapOk: null, llms: null, sitemapBody: null, headers: null },
    warnings: [],
    designRaw: collectDesignRaw(doc),
    pages: [],
    siteInventory: null,
  };
}

const COLOR_RE = /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\()/i;

function collectCssVars(doc: Document): Record<string, string> {
  const vars: Record<string, string> = {};
  try {
    for (const sheet of Array.from(doc.styleSheets)) {
      let rules: CSSRuleList;
      try { rules = sheet.cssRules; } catch { continue; /* cross-origin */ }
      for (const rule of Array.from(rules)) {
        const st = rule as CSSStyleRule;
        if (!st.selectorText || !st.selectorText.includes(':root')) continue;
        for (let i = 0; i < st.style.length; i++) {
          const name = st.style[i];
          if (!name.startsWith('--')) continue;
          const val = st.style.getPropertyValue(name).trim();
          if (COLOR_RE.test(val)) vars[name] = val;
        }
      }
    }
  } catch { /* stylesheet APIs unavailable — fine */ }
  return vars;
}

function collectComputedColors(doc: Document): string[] {
  const out: string[] = [];
  const win = doc.defaultView;
  if (!win?.getComputedStyle) return out;
  const targets = [doc.body, doc.querySelector('header'), doc.querySelector('button'), doc.querySelector('a')];
  for (const el of targets) {
    if (!el) continue;
    try {
      const cs = win.getComputedStyle(el);
      for (const v of [cs.color, cs.backgroundColor]) {
        if (v && v !== 'rgba(0, 0, 0, 0)' && !out.includes(v)) out.push(v);
      }
    } catch { /* ignore */ }
  }
  return out.slice(0, 10);
}

export async function collectWellKnown(origin: string): Promise<PageSignals['fetched']> {
  // reached distinguishes "origin answered (even 404)" from "network failure/timeout"
  const get = async (path: string): Promise<{ body: string | null; reached: boolean }> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5_000);
    try {
      const res = await fetch(origin + path, { signal: ctrl.signal, credentials: 'omit' });
      return { body: res.ok ? await res.text() : null, reached: true };
    } catch { return { body: null, reached: false }; }
    finally { clearTimeout(timer); }
  };
  const [robots, llms, sitemap] = await Promise.all([
    get('/robots.txt'),
    get('/llms.txt'),
    get('/sitemap.xml'),
  ]);
  const sitemapOk = robots.body !== null && /^sitemap:/im.test(robots.body)
    ? true
    : sitemap.reached ? sitemap.body !== null : null; // unreachable ⇒ unknown, not "missing"
  return { robots: robots.body, sitemapOk, llms: llms.body, sitemapBody: sitemap.body, headers: null };
}

const HEADERS_OF_INTEREST = [
  'server', 'x-powered-by', 'via', 'x-cache', 'cf-ray', 'cf-cache-status',
  'x-vercel-id', 'x-amz-cf-id', 'x-nf-request-id', 'x-github-request-id',
  'fly-request-id', 'x-drupal-cache', 'x-shopify-stage', 'x-litespeed-cache',
  'x-generator', 'content-security-policy', 'strict-transport-security',
  'x-frame-options', 'content-type',
];

export async function collectHeaders(url: string): Promise<Record<string, string> | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5_000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, credentials: 'omit', cache: 'no-store' });
    const out: Record<string, string> = {};
    for (const h of HEADERS_OF_INTEREST) {
      const v = res.headers.get(h);
      if (v) out[h] = v.slice(0, 200);
    }
    return out;
  } catch { return null; }
  finally { clearTimeout(timer); }
}
