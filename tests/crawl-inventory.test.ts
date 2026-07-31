import { describe, it, expect } from 'vitest';
import { parseSitemapInventory } from '../src/crawl';

const urlset = (locs: string[], lastmods: (string | null)[] = []) =>
  `<?xml version="1.0"?><urlset>` + locs.map((l, i) =>
    `<url><loc>${l}</loc>${lastmods[i] ? `<lastmod>${lastmods[i]}</lastmod>` : ''}</url>`).join('') + `</urlset>`;

describe('parseSitemapInventory', () => {
  it('reads CDATA-wrapped and image-namespaced loc entries', async () => {
    const xml = `<?xml version="1.0"?><urlset xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
      <url><loc><![CDATA[https://x.sa/products/cdata-one]]></loc>
        <image:image><image:loc>https://cdn.x.sa/a.jpg</image:loc></image:image></url>
      <url><loc>https://x.sa/products/plain</loc></url></urlset>`;
    const inv = await parseSitemapInventory(xml, async () => { throw new Error('no children'); });
    expect(inv.totalUrls).toBe(2);          // CDATA entry counted, image:loc not double-counted
    expect(inv.byType.product).toBe(2);
  });

  it('fetches sitemap-index children concurrently, not sequentially', async () => {
    const index = `<?xml version="1.0"?><sitemapindex>
      <sitemap><loc>https://x.sa/s1.xml</loc></sitemap>
      <sitemap><loc>https://x.sa/s2.xml</loc></sitemap>
      <sitemap><loc>https://x.sa/s3.xml</loc></sitemap></sitemapindex>`;
    const t0 = Date.now();
    const inv = await parseSitemapInventory(index, async () => {
      await new Promise(r => setTimeout(r, 40));
      return urlset(['https://x.sa/products/a']);
    });
    const elapsed = Date.now() - t0;
    expect(inv.totalUrls).toBe(3);
    expect(elapsed).toBeLessThan(100);      // sequential would be >=120ms
  });

  it('counts and classifies urls from a plain urlset with newest lastmod', async () => {
    const xml = urlset(
      ['https://x.sa/products/a', 'https://x.sa/products/b', 'https://x.sa/category/c', 'https://x.sa/blog/p', 'https://x.sa/random'],
      ['2026-01-01', '2026-06-15', null, '2025-12-01', null]);
    const inv = await parseSitemapInventory(xml, async () => { throw new Error('no children expected'); });
    expect(inv.totalUrls).toBe(5);
    expect(inv.byType.product).toBe(2);
    expect(inv.byType.category).toBe(1);
    expect(inv.byType.blog).toBe(1);
    expect(inv.byType.other).toBe(1);
    expect(inv.newestLastmod).toBe('2026-06-15');
    expect(inv.sitemapCount).toBe(1);
    expect(inv.truncated).toBe(false);
  });
  it('follows sitemap-index children up to the cap, skipping failed ones', async () => {
    const index = `<?xml version="1.0"?><sitemapindex>
      <sitemap><loc>https://x.sa/s1.xml</loc></sitemap>
      <sitemap><loc>https://x.sa/s2.xml</loc></sitemap>
      <sitemap><loc>https://x.sa/s3.xml</loc></sitemap>
      <sitemap><loc>https://x.sa/s4.xml</loc></sitemap></sitemapindex>`;
    const children: Record<string, string> = {
      'https://x.sa/s1.xml': urlset(['https://x.sa/products/1', 'https://x.sa/products/2']),
      'https://x.sa/s3.xml': urlset(['https://x.sa/blog/1']),
    };
    const inv = await parseSitemapInventory(index, async url => {
      if (children[url]) return children[url];
      throw new Error('404');
    });
    expect(inv.totalUrls).toBe(3);          // s4 never fetched (cap 3), s2 failed
    expect(inv.byType.product).toBe(2);
    expect(inv.sitemapCount).toBe(2);       // s1 + s3 parsed
    expect(inv.truncated).toBe(true);       // index had more children than the cap
  });
  it('caps total locs and flags truncation', async () => {
    const many = urlset(Array.from({ length: 60 }, (_, i) => `https://x.sa/products/${i}`));
    const inv = await parseSitemapInventory(many, async () => '', 3, 50);
    expect(inv.totalUrls).toBe(50);
    expect(inv.truncated).toBe(true);
  });
});
