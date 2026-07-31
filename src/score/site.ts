import type { PageScan, PageType, SiteInventory, SiteReport } from '../types';
import type { en } from '../i18n/en';

type PageCheck = { key: keyof typeof en; weight: number; productOnly?: boolean; pass(p: PageScan): boolean };

const PAGE_CHECKS: PageCheck[] = [
  { key: 'site.issue.title', weight: 2, pass: p => !!p.title && p.title.length <= 60 },
  { key: 'site.issue.description', weight: 2, pass: p => !!p.metaDescription },
  { key: 'site.issue.h1', weight: 1, pass: p => p.h1Count === 1 },
  { key: 'site.issue.alt', weight: 1, pass: p => p.images.total === 0 || p.images.withAlt / p.images.total >= 0.8 },
  { key: 'site.issue.canonical', weight: 1, pass: p => p.canonical },
  { key: 'site.issue.og', weight: 1, pass: p => p.ogComplete },
  { key: 'site.issue.productSchema', weight: 3, productOnly: true, pass: p => p.hasProductSchema },
  { key: 'site.issue.offers', weight: 1, productOnly: true, pass: p => p.hasOffers },
];

export function buildSiteReport(pages: PageScan[], inventory?: SiteInventory | null): SiteReport | undefined {
  if (!pages.length) return undefined;
  const okPages = pages.filter(p => p.ok);

  const pageScores = okPages.map(p => {
    const applicable = PAGE_CHECKS.filter(c => !c.productOnly || p.pageType === 'product');
    const denom = applicable.reduce((a, c) => a + c.weight, 0);
    const failed = applicable.filter(c => !c.pass(p));
    const score = Math.round(100 * (denom - failed.reduce((a, c) => a + c.weight, 0)) / denom);
    const top = failed.sort((a, b) => b.weight - a.weight)[0];
    return { url: p.url, pageType: p.pageType, score, topIssue: top?.key };
  });

  const byType: SiteReport['byType'] = {};
  for (const s of pageScores) {
    const t = (byType[s.pageType] ??= { count: 0, avgScore: 0 });
    t.avgScore = Math.round((t.avgScore * t.count + s.score) / (t.count + 1));
    t.count++;
  }

  const products = okPages.filter(p => p.pageType === 'product');
  const totalImgs = okPages.reduce((a, p) => a + p.images.total, 0);

  const titleGroups = new Map<string, string[]>();
  for (const p of okPages) if (p.title) {
    titleGroups.set(p.title, [...(titleGroups.get(p.title) ?? []), p.url]);
  }

  const avgTextByType: SiteReport['avgTextByType'] = {};
  for (const t of Object.keys(byType) as PageType[]) {
    const list = okPages.filter(p => p.pageType === t);
    if (list.length) avgTextByType[t] = Math.round(list.reduce((a, p) => a + p.textLength, 0) / list.length);
  }

  return {
    pagesScanned: pages.length,
    pagesFailed: pages.length - okPages.length,
    byType,
    productSchemaCoverage: products.length ? products.filter(p => p.hasProductSchema).length / products.length : null,
    altCoverage: totalImgs ? okPages.reduce((a, p) => a + p.images.withAlt, 0) / totalImgs : null,
    duplicateTitles: [...titleGroups.values()].filter(g => g.length > 1),
    missingDescriptions: okPages.filter(p => !p.metaDescription).map(p => p.url),
    pageScores,
    inventory: inventory ?? undefined,
    avgTextByType,
  };
}
