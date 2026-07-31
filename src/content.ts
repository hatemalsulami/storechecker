import { collectSignals, collectWellKnown, collectHeaders } from './collect';
import { discoverPages, crawlPages, parseSitemapInventory } from './crawl';
import type { ProbeData } from './types';

(() => {
  const w = window as any;
  if (w.__storecheckerRan) { w.__storecheckerRun?.(); return; }
  w.__storecheckerRan = true;

  let probeData: ProbeData = {};
  let probeResolve: (() => void) | null = null;

  document.addEventListener('storechecker:probe', e => {
    try { probeData = JSON.parse((e as CustomEvent).detail); } catch { /* keep {} */ }
    probeResolve?.();
  });

  const waitForProbe = () => new Promise<void>(resolve => {
    probeResolve = resolve;
    setTimeout(resolve, 1_500); // proceed without probe if it never fires
  });

  w.__storecheckerRun = async () => {
    await waitForProbe();
    const signals = collectSignals(document, location.href);
    signals.probe = probeData;
    try {
      signals.fetched = await collectWellKnown(location.origin);
    } catch (err) {
      signals.warnings.push('well-known fetch failed');
    }
    try {
      signals.fetched.headers = await collectHeaders(location.href);
    } catch { signals.warnings.push('header probe failed'); }
    const pageFetch = async (url: string) => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6_000);
      try {
        const res = await fetch(url, { signal: ctrl.signal, credentials: 'omit' });
        if (!res.ok) throw new Error(String(res.status));
        return await res.text();
      } finally { clearTimeout(timer); }
    };
    try {
      const targets = discoverPages(location.href, signals.anchors, signals.fetched.sitemapBody, signals.fetched.robots);
      if (!targets.length && signals.anchors.length) {
        signals.warnings.push('site scan: no crawlable pages found (robots.txt may disallow crawling)');
      }
      signals.pages = await crawlPages(targets, pageFetch, html => new DOMParser().parseFromString(html, 'text/html'));
      if (signals.pages.some(p => !p.ok)) signals.warnings.push(`site scan: ${signals.pages.filter(p => !p.ok).length} page(s) failed`);
      if (signals.pages.length < targets.length) signals.warnings.push(`site scan truncated: ${signals.pages.length}/${targets.length} pages scanned`);
    } catch {
      signals.warnings.push('site scan failed');
      signals.pages = [];
    }
    try {
      if (signals.fetched.sitemapBody) {
        signals.siteInventory = await parseSitemapInventory(signals.fetched.sitemapBody, pageFetch);
      }
    } catch { signals.warnings.push('sitemap inventory failed'); }
    chrome.runtime.sendMessage({ type: 'signals', signals });
  };

  w.__storecheckerRun();
})();
