// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { collectSignals } from '../../src/collect';

function docFrom(html: string): Document {
  const d = document.implementation.createHTMLDocument('');
  d.documentElement.innerHTML = html;
  return d;
}

describe('designRaw collection', () => {
  it('collects shopify section types', () => {
    const d = docFrom(`<body>
      <div id="shopify-section-slideshow" data-section-type="slideshow"></div>
      <div id="shopify-section-featured-collection"></div></body>`);
    const s = collectSignals(d, 'https://x.example/');
    expect(s.designRaw.shopifySections).toEqual(['slideshow', 'featured-collection']);
  });

  it('scans top-level sections with image/heading/price/video signals', () => {
    const d = docFrom(`<body><main>
      <section class="hero-swiper"><img><img><img></section>
      <section class="products"><h3>عطر</h3><span>120 ر.س</span></section>
      <section><iframe src="data:text/html,youtube-embed"></iframe></section>
    </main></body>`);
    const s = collectSignals(d, 'https://x.example/');
    expect(s.designRaw.domSections.length).toBe(3);
    expect(s.designRaw.domSections[0]).toMatchObject({ imgs: 3, nearTop: true });
    expect(s.designRaw.domSections[0].cls).toContain('hero-swiper');
    expect(s.designRaw.domSections[1].hasPrice).toBe(true);
    expect(s.designRaw.domSections[2].hasVideo).toBe(true);
  });

  it('caps domSections at 30 and textSample at 60 chars', () => {
    const many = Array.from({ length: 40 }, () => `<section>${'نص '.repeat(50)}</section>`).join('');
    const d = docFrom(`<body><main>${many}</main></body>`);
    const s = collectSignals(d, 'https://x.example/');
    expect(s.designRaw.domSections.length).toBe(30);
    expect(s.designRaw.domSections[0].textSample.length).toBeLessThanOrEqual(60);
  });
});
