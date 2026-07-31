// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { collectSignals } from '../src/collect';

function docFrom(html: string): Document {
  const d = document.implementation.createHTMLDocument('');
  d.documentElement.innerHTML = html;
  return d;
}

describe('collectSignals', () => {
  it('collects title, lang, dir, metas', () => {
    const d = docFrom(`<head><title>متجري</title>
      <meta name="description" content="أفضل متجر">
      <meta property="og:title" content="OG"></head><body></body>`);
    d.documentElement.setAttribute('lang', 'ar');
    d.documentElement.setAttribute('dir', 'rtl');
    const s = collectSignals(d, 'https://shop.example/');
    expect(s.title).toBe('متجري');
    expect(s.htmlLang).toBe('ar');
    expect(s.htmlDir).toBe('rtl');
    expect(s.metas['description']).toBe('أفضل متجر');
    expect(s.metas['og:title']).toBe('OG');
    expect(s.https).toBe(true);
  });

  it('collects scripts, links, hreflangs, jsonld, headings, images, custom elements', () => {
    const d = docFrom(`<head>
      <link rel="canonical" href="https://shop.example/">
      <link rel="alternate" hreflang="en" href="https://shop.example/en">
      <script type="application/ld+json">{"@type":"Product"}</script>
      <script src="https://cdn.salla.sa/app.js"></script></head>
      <body><h1>Hi</h1><h3>skip</h3>
      <img src="a.jpg" alt="ok"><img src="b.jpg">
      <salla-button></salla-button>
      <a href="/faq">الأسئلة الشائعة</a></body>`);
    const s = collectSignals(d, 'http://shop.example/');
    expect(s.https).toBe(false);
    expect(s.scriptSrcs).toContain('https://cdn.salla.sa/app.js');
    expect(s.linkHrefs).toContain('canonical|https://shop.example/');
    expect(s.hreflangs).toEqual([{ lang: 'en', href: 'https://shop.example/en' }]);
    expect(s.jsonLd).toEqual([{ '@type': 'Product' }]);
    expect(s.headings).toEqual([1, 3]);
    expect(s.images).toEqual({ total: 2, withAlt: 1 });
    expect(s.tagNames).toContain('salla-button');
    expect(s.anchors.some(a => a.href === '/faq')).toBe(true);
  });

  it('tolerates malformed json-ld', () => {
    const d = docFrom(`<head><script type="application/ld+json">{bad</script></head><body></body>`);
    expect(collectSignals(d, 'https://x.example/').jsonLd).toEqual([]);
  });
});
