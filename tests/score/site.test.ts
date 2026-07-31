import { describe, it, expect } from 'vitest';
import { buildSiteReport } from '../../src/score/site';
import type { PageScan, SiteInventory } from '../../src/types';

const page = (over: Partial<PageScan>): PageScan => ({
  url: 'https://x.sa/p', pageType: 'product', ok: true, title: 'عنوان جيد للمنتج',
  metaDescription: 'وصف', h1Count: 1, images: { total: 10, withAlt: 9 },
  hasProductSchema: true, hasOffers: true, canonical: true, ogComplete: true,
  textLength: 900, ...over,
});

describe('buildSiteReport', () => {
  it('undefined when nothing scanned', () => {
    expect(buildSiteReport([])).toBeUndefined();
  });
  it('perfect product page scores 100; coverage aggregates', () => {
    const r = buildSiteReport([page({}), page({ url: 'https://x.sa/p2', hasProductSchema: false, hasOffers: false })])!;
    expect(r.pagesScanned).toBe(2);
    expect(r.productSchemaCoverage).toBe(0.5);
    expect(r.pageScores[0].score).toBe(100);
    expect(r.pageScores[1].score).toBeLessThan(100);
    expect(r.pageScores[1].topIssue).toBe('site.issue.productSchema');
  });
  it('detects duplicate titles and missing descriptions; failed pages counted not scored', () => {
    const r = buildSiteReport([
      page({ url: 'https://x.sa/a', title: 'نفس العنوان' }),
      page({ url: 'https://x.sa/b', title: 'نفس العنوان', metaDescription: undefined }),
      page({ url: 'https://x.sa/c', ok: false }),
    ])!;
    expect(r.duplicateTitles).toEqual([['https://x.sa/a', 'https://x.sa/b']]);
    expect(r.missingDescriptions).toEqual(['https://x.sa/b']);
    expect(r.pagesFailed).toBe(1);
    expect(r.pageScores.length).toBe(2);
  });
  it('altCoverage aggregates across pages; null when no images', () => {
    const r = buildSiteReport([
      page({ images: { total: 5, withAlt: 5 } }),
      page({ url: 'https://x.sa/2', images: { total: 5, withAlt: 0 } }),
    ])!;
    expect(r.altCoverage).toBe(0.5);
    expect(buildSiteReport([page({ images: { total: 0, withAlt: 0 } })])!.altCoverage).toBeNull();
  });
  it('carries inventory through and computes avgTextByType', () => {
    const inv: SiteInventory = {
      totalUrls: 10, byType: { product: 8, blog: 2 }, sitemapCount: 1, truncated: false,
    };
    const r = buildSiteReport([
      page({ url: 'https://x.sa/a', textLength: 800 }),
      page({ url: 'https://x.sa/b', textLength: 1000 }),
    ], inv)!;
    expect(r.inventory).toBe(inv);
    expect(r.avgTextByType.product).toBe(900);
  });
  it('avgTextByType is computed even without inventory; inventory absent', () => {
    const r = buildSiteReport([page({})])!;
    expect(r.inventory).toBeUndefined();
    expect(r.avgTextByType.product).toBe(900);
  });
});
