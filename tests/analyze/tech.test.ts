import { describe, it, expect } from 'vitest';
import { analyzeTech, extractTrackingIds } from '../../src/analyze/tech';
import { makeSignals } from '../helpers/signals';

const names = (s: Parameters<typeof makeSignals>[0]) => analyzeTech(makeSignals(s)).map(t => t.name);

describe('analyzeTech', () => {
  it('detects from script urls with evidence', () => {
    const t = analyzeTech(makeSignals({ scriptSrcs: ['https://static.klaviyo.com/onsite/js/klaviyo.js'] }));
    expect(t[0]).toMatchObject({ name: 'Klaviyo', category: 'email-marketing' });
    expect(t[0].evidence).toContain('klaviyo');
    expect(t[0].confidence).toBeGreaterThan(0);
  });
  it('detects from stylesheet link hrefs too', () => {
    expect(names({ linkHrefs: ['stylesheet|https://fonts.googleapis.com/css2?family=Cairo'] }))
      .toContain('Google Fonts');
  });
  it('detects from response headers', () => {
    const t = analyzeTech(makeSignals({
      fetched: { robots: null, sitemapOk: null, llms: null, sitemapBody: null,
        headers: { 'cf-ray': 'abc123', server: 'nginx', 'x-vercel-id': 'iad1' } },
    }));
    const n = t.map(x => x.name);
    expect(n).toContain('Cloudflare');
    expect(n).toContain('Nginx');
    expect(n).toContain('Vercel');
    expect(t.find(x => x.name === 'Cloudflare')!.evidence).toContain('cf-ray');
  });
  it('detects from probe globals and carries versions', () => {
    const t = analyzeTech(makeSignals({
      probe: { stack: { globals: ['jQuery', 'Next.js', 'React'], versions: { jQuery: '3.6.0' } } },
    }));
    expect(t.find(x => x.name === 'jQuery')).toMatchObject({ version: '3.6.0', confidence: 1 });
    expect(t.map(x => x.name)).toContain('Next.js');
  });
  it('detects from the generator meta tag', () => {
    expect(names({ metas: { generator: 'Drupal 10 (https://www.drupal.org)' } })).toContain('Drupal');
  });
  it('dedupes a tech found by several sources and keeps the strongest confidence', () => {
    const t = analyzeTech(makeSignals({
      scriptSrcs: ['https://connect.facebook.net/en_US/fbevents.js'],
      probe: { stack: { globals: ['Meta Pixel'], versions: {} } },
    }));
    expect(t.filter(x => x.name === 'Meta Pixel').length).toBe(1);
    expect(t.find(x => x.name === 'Meta Pixel')!.confidence).toBe(1);
  });
  it('sorts by category order', () => {
    const t = analyzeTech(makeSignals({
      scriptSrcs: ['https://static.hotjar.com/c/hotjar.js', 'https://cdn.jsdelivr.net/npm/x'],
    }));
    expect(t[0].name).toBe('jsDelivr');   // cdn precedes analytics
  });
  it('returns [] when nothing matches', () => {
    expect(analyzeTech(makeSignals())).toEqual([]);
  });
  it('keeps WhatsApp chat detection from anchors', () => {
    expect(names({ anchors: [{ href: 'https://wa.me/966500000000', text: 'واتساب' }] }))
      .toContain('WhatsApp chat');
  });
});

describe('extractTrackingIds', () => {
  it('pulls GA4, GTM, Ads, Meta, TikTok and Snap ids', () => {
    const s = makeSignals({
      scriptSrcs: ['https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ'],
      inlineScriptSample: `
        (function(){ 'GTM-WXYZ12'; gtag('config','AW-987654321');
        fbq('init','1234567890123'); ttq.load('CJKL9012MNOP');
        snaptr('init','abc-def-123'); })();`,
    });
    const ids = extractTrackingIds(s);
    expect(ids['Google Analytics 4']).toContain('G-ABC123XYZ');
    expect(ids['Google Tag Manager']).toContain('GTM-WXYZ12');
    expect(ids['Google Ads']).toContain('AW-987654321');
    expect(ids['Meta Pixel']).toContain('1234567890123');
    expect(ids['TikTok Pixel']).toContain('CJKL9012MNOP');
    expect(ids['Snap Pixel']).toContain('abc-def-123');
  });
  it('is empty when no ids are present', () => {
    expect(extractTrackingIds(makeSignals())).toEqual({});
  });
});
