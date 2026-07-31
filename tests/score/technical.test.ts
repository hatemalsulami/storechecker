import { describe, it, expect } from 'vitest';
import { technicalChecks } from '../../src/score/checks/technical';
import { makeSignals } from '../helpers/signals';
import type { StoreProfile } from '../../src/types';

const p = { detection: { platform: 'unknown', confidence: 0, evidence: [] }, languages: [] } as unknown as StoreProfile;
const run = (id: string, partial: Parameters<typeof makeSignals>[0], prof: StoreProfile = p) =>
  technicalChecks.find(c => c.id === id)!.run(makeSignals(partial), prof).status;

describe('technical checks', () => {
  it('https', () => {
    expect(run('technical.https', { https: true })).toBe('pass');
    expect(run('technical.https', { https: false })).toBe('fail');
  });
  it('robots: na unreachable, fail blocks all, pass ok', () => {
    expect(run('technical.robots', { fetched: { robots: null, sitemapOk: null, llms: null, sitemapBody: null, headers: null } })).toBe('na');
    expect(run('technical.robots', { fetched: { robots: 'User-agent: *\nDisallow: /', sitemapOk: null, llms: null, sitemapBody: null, headers: null } })).toBe('fail');
    expect(run('technical.robots', { fetched: { robots: 'User-agent: *\nDisallow:', sitemapOk: null, llms: null, sitemapBody: null, headers: null } })).toBe('pass');
  });
  it('robots: handle back-to-back groups without blank lines', () => {
    // GPTBot allowed but wildcard disallows → should fail (wildcard blocks all)
    expect(run('technical.robots', { fetched: { robots: 'User-agent: GPTBot\nAllow: /\nUser-agent: *\nDisallow: /', sitemapOk: null, llms: null, sitemapBody: null, headers: null } })).toBe('fail');
  });
  it('sitemap', () => {
    expect(run('technical.sitemap', { fetched: { robots: null, sitemapOk: true, llms: null, sitemapBody: null, headers: null } })).toBe('pass');
    expect(run('technical.sitemap', { fetched: { robots: null, sitemapOk: false, llms: null, sitemapBody: null, headers: null } })).toBe('fail');
    expect(run('technical.sitemap', { fetched: { robots: null, sitemapOk: null, llms: null, sitemapBody: null, headers: null } })).toBe('na');
  });
  it('canonical present', () => {
    expect(run('technical.canonical', { linkHrefs: ['canonical|https://x.example/'] })).toBe('pass');
    expect(run('technical.canonical', {})).toBe('fail');
  });
  it('hreflang: na when single language, pass when pairs exist', () => {
    expect(run('technical.hreflang', {})).toBe('na');
    expect(run('technical.hreflang', {
      hreflangs: [{ lang: 'ar', href: '/' }, { lang: 'en', href: '/en' }],
    })).toBe('pass');
    expect(run('technical.hreflang', {
      htmlLang: 'ar',
      anchors: [{ href: '/en', text: 'English' }],
      hreflangs: [],
    })).toBe('na'); // we can't prove multilingual from one anchor — stays na
  });
  it('hreflang: fail when the store profile itself is multilingual but has no alternates', () => {
    const multilingual = { ...p, languages: [{ code: 'ar' }, { code: 'en' }] } as unknown as StoreProfile;
    expect(run('technical.hreflang', { hreflangs: [] }, multilingual)).toBe('fail');
  });
  it('og tags: pass all three, warn partial, fail none', () => {
    expect(run('technical.og', { metas: { 'og:title': 'x', 'og:image': 'y', 'og:description': 'z' } })).toBe('pass');
    expect(run('technical.og', { metas: { 'og:title': 'x' } })).toBe('warn');
    expect(run('technical.og', {})).toBe('fail');
  });
  it('twitter card / favicon / viewport', () => {
    expect(run('technical.twitter', { metas: { 'twitter:card': 'summary' } })).toBe('pass');
    expect(run('technical.twitter', {})).toBe('warn');
    expect(run('technical.favicon', { linkHrefs: ['icon|/favicon.ico'] })).toBe('pass');
    expect(run('technical.favicon', {})).toBe('warn');
    expect(run('technical.viewport', { metas: { viewport: 'width=device-width' } })).toBe('pass');
    expect(run('technical.viewport', {})).toBe('fail');
  });
  it('every non-pass technical check carries bilingual fix advice', () => {
    for (const c of technicalChecks) {
      const fix = c.fix?.('salla');
      expect(fix?.ar, c.id).toBeTruthy();
      expect(fix?.en, c.id).toBeTruthy();
    }
  });
});
