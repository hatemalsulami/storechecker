import type { PageSignals } from '../../src/types';

export function makeSignals(partial: Partial<PageSignals> = {}): PageSignals {
  return {
    url: 'https://example.com/',
    https: true,
    htmlAttrs: {},
    metas: {},
    scriptSrcs: [],
    linkHrefs: [],
    hreflangs: [],
    inlineScriptSample: '',
    jsonLd: [],
    headings: [],
    images: { total: 0, withAlt: 0 },
    anchors: [],
    bodyText: '',
    tagNames: [],
    cssVars: {},
    computedColors: [],
    probe: {},
    fetched: { robots: null, sitemapOk: null, llms: null, sitemapBody: null, headers: null },
    warnings: [],
    designRaw: { rootVars: {}, shopifySections: [], domSections: [] },
    pages: [],
    siteInventory: null,
    ...partial,
  };
}
