import { describe, it, expect } from 'vitest';
import { geoChecks } from '../../src/score/checks/geo';
import { makeSignals } from '../helpers/signals';
import type { StoreProfile } from '../../src/types';

const p = { detection: { platform: 'unknown', confidence: 0, evidence: [] } } as unknown as StoreProfile;
const run = (id: string, partial: Parameters<typeof makeSignals>[0]) =>
  geoChecks.find(c => c.id === id)!.run(makeSignals(partial), p).status;
const runFull = (id: string, partial: Parameters<typeof makeSignals>[0]) =>
  geoChecks.find(c => c.id === id)!.run(makeSignals(partial), p);
const fetched = (robots: string | null, llms: string | null = null) =>
  ({ robots, sitemapOk: null, llms, sitemapBody: null, headers: null });

describe('geo checks', () => {
  it('ai bots: fail when GPTBot blocked, pass when allowed/unmentioned, na without robots', () => {
    expect(run('geo.aiBots', { fetched: fetched('User-agent: GPTBot\nDisallow: /') })).toBe('fail');
    expect(run('geo.aiBots', { fetched: fetched('User-agent: *\nDisallow:') })).toBe('pass');
    expect(run('geo.aiBots', { fetched: fetched(null) })).toBe('na');
  });
  it('ai bots: handle back-to-back groups without blank lines', () => {
    // GPTBot explicitly allowed, but the wildcard still disallows everything, and
    // the other three AI bots have no group of their own — they fall back to the
    // wildcard and are blocked, so the check fails overall.
    expect(run('geo.aiBots', { fetched: fetched('User-agent: *\nDisallow: /\nUser-agent: GPTBot\nAllow: /') })).toBe('fail');
    // GPTBot disallowed explicitly → should fail
    expect(run('geo.aiBots', { fetched: fetched('User-agent: *\nDisallow: /\nUser-agent: GPTBot\nDisallow: /') })).toBe('fail');
  });
  it('ai bots: wildcard Disallow: / with no bot-specific groups blocks all AI bots', () => {
    expect(run('geo.aiBots', { fetched: fetched('User-agent: *\nDisallow: /') })).toBe('fail');
  });
  it('ai bots: fallback to wildcard is per-bot, not per-file — GPTBot allowed explicitly, the rest inherit the wildcard block', () => {
    const r = runFull('geo.aiBots', { fetched: fetched('User-agent: *\nDisallow: /\nUser-agent: GPTBot\nAllow: /') });
    expect(r.status).toBe('fail');
    expect(r.evidence).toContain('PerplexityBot');
    expect(r.evidence).toContain('ClaudeBot');
    expect(r.evidence).toContain('Google-Extended');
    expect(r.evidence).not.toContain('GPTBot');
  });
  it('llms.txt: pass present, warn absent (emerging standard)', () => {
    expect(run('geo.llms', { fetched: fetched('x', '# store info') })).toBe('pass');
    expect(run('geo.llms', { fetched: fetched('x', null) })).toBe('warn');
  });
  it('faq page discoverable in nav', () => {
    expect(run('geo.faqPage', { anchors: [{ href: '/faq', text: 'FAQ' }] })).toBe('pass');
    expect(run('geo.faqPage', { anchors: [{ href: '/x', text: 'الأسئلة الشائعة' }] })).toBe('pass');
    expect(run('geo.faqPage', {})).toBe('fail');
  });
  it('policy pages discoverable', () => {
    expect(run('geo.policies', {
      anchors: [
        { href: '/shipping', text: 'سياسة الشحن' },
        { href: '/returns', text: 'الاستبدال والاسترجاع' },
      ],
    })).toBe('pass');
    expect(run('geo.policies', { anchors: [{ href: '/shipping', text: 'الشحن' }] })).toBe('warn');
    expect(run('geo.policies', {})).toBe('fail');
  });
  it('answerability: pass with real paragraphs, fail image-only page', () => {
    expect(run('geo.answerability', { bodyText: 'متجر متخصص في العطور الفاخرة. '.repeat(30) })).toBe('pass');
    expect(run('geo.answerability', { bodyText: 'تسوق الآن' })).toBe('fail');
  });
  it('store description present in metadata', () => {
    expect(run('geo.storeDescription', { metas: { description: 'وصف كافٍ للمتجر يشرح ماذا يبيع' } })).toBe('pass');
    expect(run('geo.storeDescription', {})).toBe('fail');
  });
  it('every non-pass geo check carries bilingual fix advice', () => {
    for (const c of geoChecks) {
      const fix = c.fix?.('salla');
      expect(fix?.ar, c.id).toBeTruthy();
      expect(fix?.en, c.id).toBeTruthy();
    }
  });
});
