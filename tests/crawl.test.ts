// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { discoverPages, crawlPages, classifyUrl, robotsDisallowedPaths } from '../src/crawl';

const A = (href: string, text = '') => ({ href, text });

describe('classifyUrl', () => {
  it('classifies by path and anchor text', () => {
    expect(classifyUrl('https://x.sa/products/perfume-1', '')).toBe('product');
    expect(classifyUrl('https://x.sa/p123456', '')).toBe('product');
    expect(classifyUrl('https://x.sa/category/oud', '')).toBe('category');
    expect(classifyUrl('https://x.sa/collections/all', '')).toBe('category');
    expect(classifyUrl('https://x.sa/page/shipping-policy', 'سياسة الشحن')).toBe('policy');
    expect(classifyUrl('https://x.sa/faq', '')).toBe('faq');
    expect(classifyUrl('https://x.sa/about', 'من نحن')).toBe('about');
    expect(classifyUrl('https://x.sa/blog/post-1', '')).toBe('blog');
    expect(classifyUrl('https://x.sa/random', '')).toBe('other');
  });
});

describe('discoverPages', () => {
  it('same-origin only, deduped, capped per type, excludes current url', () => {
    const anchors = [
      A('/products/a'), A('/products/b'), A('/products/c'), A('/products/d'),
      A('/products/e'), A('/products/a'),                       // dup + over cap
      A('https://other.example/products/x'),                    // cross-origin
      A('/category/one'), A('/faq', 'الأسئلة الشائعة'), A('/about'),
      A('/'),                                                   // current page
    ];
    const out = discoverPages('https://x.sa/', anchors, null);
    const products = out.filter(t => t.pageType === 'product');
    expect(products.length).toBe(4);
    expect(out.every(t => t.url.startsWith('https://x.sa/'))).toBe(true);
    expect(out.some(t => t.url === 'https://x.sa/')).toBe(false);
    expect(new Set(out.map(t => t.url)).size).toBe(out.length);
  });
  it('resolves document-relative hrefs against the current page, not the origin', () => {
    const out = discoverPages('https://x.sa/collections/oud/', [A('perfume-1/', 'العطر منتج')], null);
    expect(out).toContainEqual({ url: 'https://x.sa/collections/oud/perfume-1/', pageType: 'product' });
  });
  it('excludes the current page across a #hash variant', () => {
    const anchors = [A('/about'), A('/about-us', 'من نحن')];
    const out = discoverPages('https://x.sa/about#top', anchors, null);
    expect(out.some(t => t.url === 'https://x.sa/about')).toBe(false);
    expect(out.some(t => t.url.includes('about-us'))).toBe(true);
  });
  it('excludes the current page across a ?utm-style query variant', () => {
    const anchors = [A('about?utm_source=x'), A('/about-us', 'من نحن')];
    const out = discoverPages('https://x.sa/about?utm_source=x#top', anchors, null);
    expect(out.some(t => t.url === 'https://x.sa/about?utm_source=x')).toBe(false);
    expect(out.some(t => t.url.includes('about-us'))).toBe(true);
  });
  it('fills product slots from sitemap when anchors lack them', () => {
    const sitemap = `<?xml version="1.0"?><urlset>
      <url><loc>https://x.sa/products/s1</loc></url>
      <url><loc>https://x.sa/products/s2</loc></url>
      <url><loc>https://x.sa/blog/post</loc></url></urlset>`;
    const out = discoverPages('https://x.sa/', [], sitemap);
    expect(out.filter(t => t.pageType === 'product').length).toBe(2);
    expect(out.filter(t => t.pageType === 'blog').length).toBe(1);
  });
});

describe('robotsDisallowedPaths', () => {
  it('extracts Disallow paths from the * user-agent group', () => {
    const robots = [
      'User-agent: *',
      'Disallow: /checkout',
      'Disallow: /admin',
      '',
      'User-agent: Googlebot',
      'Disallow: /private',
    ].join('\n');
    expect(robotsDisallowedPaths(robots)).toEqual(['/checkout', '/admin']);
  });
  it('returns an empty list for null input or a missing * group', () => {
    expect(robotsDisallowedPaths(null)).toEqual([]);
    expect(robotsDisallowedPaths('User-agent: Googlebot\nDisallow: /x')).toEqual([]);
  });
});

describe('discoverPages honors robots.txt', () => {
  it('Disallow: /checkout blocks /checkout/x but not /products/a', () => {
    const robots = 'User-agent: *\nDisallow: /checkout';
    const anchors = [A('/checkout/x', 'منتج'), A('/products/a')];
    const out = discoverPages('https://x.sa/', anchors, null, robots);
    expect(out.some(t => t.url.includes('/checkout'))).toBe(false);
    expect(out.some(t => t.url.includes('/products/a'))).toBe(true);
  });
  it('Disallow: / blocks every candidate', () => {
    const robots = 'User-agent: *\nDisallow: /';
    const anchors = [A('/products/a'), A('/category/x')];
    const out = discoverPages('https://x.sa/', anchors, null, robots);
    expect(out.length).toBe(0);
  });
});

describe('crawlPages', () => {
  const target = (n: string, pageType = 'product' as const) => ({ url: `https://x.sa/${n}`, pageType });
  const goodHtml = `<html><head><title>t</title><meta name="description" content="d">
    <link rel="canonical" href="https://x.sa/p"><meta property="og:title" content="x">
    <meta property="og:image" content="x"><meta property="og:description" content="x">
    <script type="application/ld+json">{"@type":"Product","offers":{"price":"1"}}</script>
    </head><body><h1>h</h1><img alt="a"><p>${'نص '.repeat(100)}</p></body></html>`;

  it('produces PageScan entries from fetched html', async () => {
    const scans = await crawlPages([target('a')], async () => goodHtml,
      html => new DOMParser().parseFromString(html, 'text/html'));
    expect(scans[0]).toMatchObject({
      ok: true, pageType: 'product', title: 't', h1Count: 1,
      hasProductSchema: true, hasOffers: true, canonical: true, ogComplete: true,
    });
    expect(scans[0].images).toEqual({ total: 1, withAlt: 1 });
  });
  it('scopes hasOffers to the Product JSON-LD block, ignoring unrelated offers elsewhere', async () => {
    const html = `<html><head><title>t</title>
      <script type="application/ld+json">{"@type":"Product","name":"x"}</script>
      <script type="application/ld+json">{"@type":"WebSite","offers":"unrelated"}</script>
      </head><body><h1>h</h1></body></html>`;
    const scans = await crawlPages([target('a')], async () => html,
      html => new DOMParser().parseFromString(html, 'text/html'));
    expect(scans[0].hasProductSchema).toBe(true);
    expect(scans[0].hasOffers).toBe(false);
  });
  it('a failed fetch yields ok:false and does not break the batch', async () => {
    const scans = await crawlPages([target('a'), target('b')],
      async url => { if (url.endsWith('/a')) throw new Error('down'); return goodHtml; },
      html => new DOMParser().parseFromString(html, 'text/html'));
    expect(scans.find(s => s.url.endsWith('/a'))!.ok).toBe(false);
    expect(scans.find(s => s.url.endsWith('/b'))!.ok).toBe(true);
  });
  it('stops launching new fetches after the budget elapses', async () => {
    let calls = 0;
    const scans = await crawlPages(
      Array.from({ length: 8 }, (_, i) => target(String(i))),
      async () => { calls++; await new Promise(r => setTimeout(r, 30)); return goodHtml; },
      html => new DOMParser().parseFromString(html, 'text/html'),
      50, 2);
    expect(calls).toBeLessThan(8);
    expect(scans.length).toBeLessThan(8);
  });
});
