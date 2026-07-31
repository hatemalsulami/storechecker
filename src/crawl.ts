import type { PageScan, PageType, SiteInventory } from './types';
import { parseRobotsGroups } from './score/checks/robots';

const RULES: [PageType, RegExp][] = [
  ['product', /\/(products?|item)\/|\/p\d|\/p\/|منتج/i],
  ['category', /\/(category|categories|collections?|cat)\//i],
  ['policy', /policy|سياسة|terms|شروط|shipping|شحن|return|استرجاع/i],
  ['faq', /faq|الأسئلة|اسئلة/i],
  ['about', /about|من-نحن|من_نحن|عن-المتجر/i],
  ['blog', /\/blog|\/news|مقالات|مدونة/i],
];

export function classifyUrl(url: string, anchorText: string): PageType {
  const hay = `${url} ${anchorText}`;
  for (const [type, re] of RULES) if (re.test(hay)) return type;
  return 'other';
}

const CAPS: Record<PageType, number> = {
  product: 4, category: 3, policy: 2, faq: 1, about: 1, blog: 1, other: 0,
};

/**
 * Disallow paths from robots.txt's `*` user-agent group (decision: the crawler respects them).
 * Prefix-only matching — `Allow:` overrides and `*`/`$` wildcards are not interpreted.
 */
export function robotsDisallowedPaths(robots: string | null): string[] {
  if (!robots) return [];
  const star = parseRobotsGroups(robots).find(g => g.agents.includes('*'));
  if (!star) return [];
  return star.rules
    .filter(r => /^disallow:/i.test(r))
    .map(r => r.replace(/^disallow:\s*/i, '').trim())
    .filter(p => p.length > 0);
}

export function discoverPages(
  currentUrl: string,
  anchors: { href: string; text: string }[],
  sitemapXml: string | null,
  robotsTxt: string | null = null,
): { url: string; pageType: PageType }[] {
  const origin = new URL(currentUrl).origin;
  const currentKey = (() => { const c = new URL(currentUrl); c.hash = ''; return c.href; })();
  const disallowed = robotsDisallowedPaths(robotsTxt);
  const counts: Record<PageType, number> = { product: 0, category: 0, policy: 0, faq: 0, about: 0, blog: 0, other: 0 };
  const seen = new Set<string>();
  const out: { url: string; pageType: PageType }[] = [];

  const consider = (rawUrl: string, text: string) => {
    let abs: URL;
    // Resolve against the current page, not the origin — anchors carry raw,
    // often document-relative, href attributes (e.g. "perfume-1/").
    try { abs = new URL(rawUrl, currentUrl); } catch { return; }
    if (abs.origin !== origin) return;
    abs.hash = '';
    const url = abs.href;
    // Compare on origin+pathname+search with the hash stripped on both sides.
    if (url === currentKey || seen.has(url)) return;
    if (disallowed.some(p => abs.pathname.startsWith(p))) return;
    const pageType = classifyUrl(url, text);
    if (counts[pageType] >= CAPS[pageType]) return;
    seen.add(url);
    counts[pageType]++;
    out.push({ url, pageType });
  };

  for (const a of anchors) consider(a.href, a.text);
  if (sitemapXml) {
    for (const m of sitemapXml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) consider(m[1], '');
  }
  return out;
}

export async function parseSitemapInventory(
  xml: string,
  fetchChild: (url: string) => Promise<string>,
  maxChildren = 3,
  maxLocs = 2000,
): Promise<SiteInventory> {
  const byType: Partial<Record<PageType, number>> = {};
  let totalUrls = 0;
  let newestLastmod: string | undefined;
  let truncated = false;
  let sitemapCount = 0;

  // `<loc>` may wrap its URL in CDATA; `[^<\s]+` alone would skip those entries.
  const LOC_RE = /<loc>\s*(?:<!\[CDATA\[\s*)?([^<\s\]]+)/;

  const parseUrlset = (body: string) => {
    sitemapCount++;
    for (const m of body.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
      if (totalUrls >= maxLocs) { truncated = true; return; }
      const loc = m[1].match(LOC_RE)?.[1];
      if (!loc) continue;
      totalUrls++;
      const type = classifyUrl(loc, '');
      byType[type] = (byType[type] ?? 0) + 1;
      const lastmod = m[1].match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/)?.[1];
      if (lastmod && (!newestLastmod || lastmod > newestLastmod)) newestLastmod = lastmod;
    }
  };

  if (/<sitemapindex[\s>]/i.test(xml)) {
    const childLocs = [...xml.matchAll(new RegExp(LOC_RE.source, 'g'))].map(m => m[1]);
    if (childLocs.length > maxChildren) truncated = true;
    // Fetched concurrently: sequential children would add up to maxChildren × the
    // per-request timeout on top of the crawl, overrunning the analyze budget.
    const bodies = await Promise.all(
      childLocs.slice(0, maxChildren).map(c => fetchChild(c).catch(() => null)),
    );
    for (const body of bodies) {
      if (body === null) continue;          // child failed — skip
      parseUrlset(body);
      if (totalUrls >= maxLocs) break;
    }
  } else {
    parseUrlset(xml);
  }

  return { totalUrls, byType, sitemapCount, newestLastmod, truncated };
}

export async function crawlPages(
  targets: { url: string; pageType: PageType }[],
  fetchFn: (url: string) => Promise<string>,
  parseFn: (html: string) => Document,
  budgetMs = 12_000,
  concurrency = 3,
): Promise<PageScan[]> {
  const deadline = Date.now() + budgetMs;
  const queue = [...targets];
  const scans: PageScan[] = [];

  const scanOne = async (t: { url: string; pageType: PageType }): Promise<PageScan> => {
    try {
      const doc = parseFn(await fetchFn(t.url));
      const metas = (sel: string) => doc.querySelector(sel)?.getAttribute('content') ?? undefined;
      const imgs = Array.from(doc.querySelectorAll('img'));
      const ldBlocks = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'))
        .map(s => s.textContent || '');
      const productBlocks = ldBlocks.filter(b => b.includes('"Product"'));
      return {
        url: t.url, pageType: t.pageType, ok: true,
        title: doc.querySelector('title')?.textContent?.trim() || undefined,
        metaDescription: metas('meta[name="description"]'),
        h1Count: doc.querySelectorAll('h1').length,
        images: { total: imgs.length, withAlt: imgs.filter(i => (i.getAttribute('alt') || '').trim()).length },
        hasProductSchema: productBlocks.length > 0,
        hasOffers: productBlocks.some(b => b.includes('"offers"')),
        canonical: !!doc.querySelector('link[rel="canonical"]'),
        ogComplete: !!(metas('meta[property="og:title"]') && metas('meta[property="og:image"]') && metas('meta[property="og:description"]')),
        textLength: (doc.body?.textContent || '').replace(/\s+/g, ' ').trim().length,
      };
    } catch {
      return {
        url: t.url, pageType: t.pageType, ok: false, h1Count: 0,
        images: { total: 0, withAlt: 0 }, hasProductSchema: false, hasOffers: false,
        canonical: false, ogComplete: false, textLength: 0,
      };
    }
  };

  const workers = Array.from({ length: concurrency }, async () => {
    while (queue.length && Date.now() < deadline) {
      const t = queue.shift()!;
      scans.push(await scanOne(t));
    }
  });
  await Promise.all(workers);
  return scans;
}
