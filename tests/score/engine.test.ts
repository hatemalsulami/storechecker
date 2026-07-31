import { describe, it, expect } from 'vitest';
import { runChecks } from '../../src/score/engine';
import { makeSignals } from '../helpers/signals';
import type { CheckDef, StoreProfile } from '../../src/types';

const profile = { detection: { platform: 'salla', confidence: 1, evidence: [] } } as unknown as StoreProfile;
const def = (id: string, group: CheckDef['group'], weight: number, status: 'pass' | 'warn' | 'fail' | 'na'): CheckDef =>
  ({ id, group, weight, run: () => ({ status }) });

describe('runChecks', () => {
  it('scores groups with partial credit for warn and excludes na', () => {
    const r = runChecks([
      def('a', 'onpage', 2, 'pass'),
      def('b', 'onpage', 2, 'fail'),
      def('c', 'onpage', 2, 'warn'),
      def('d', 'onpage', 5, 'na'),
    ], makeSignals(), profile);
    // (2*1 + 2*0 + 2*0.5) / 6 = 0.5 → 50
    expect(r.groups.onpage.score).toBe(50);
    expect(r.groups.onpage.applicable).toBe(true);
  });
  it('overall is mean of applicable groups only', () => {
    const r = runChecks([
      def('a', 'onpage', 1, 'pass'),      // 100
      def('b', 'technical', 1, 'fail'),   // 0
      def('c', 'structured', 1, 'na'),    // excluded
    ], makeSignals(), profile);
    expect(r.overall).toBe(50);
    expect(r.groups.structured.applicable).toBe(false);
  });
  it('topGaps ranks fails above warns, by weight', () => {
    const r = runChecks([
      def('smallwarn', 'onpage', 1, 'warn'),
      def('bigfail', 'geo', 3, 'fail'),
      def('midfail', 'technical', 2, 'fail'),
      def('ok', 'onpage', 3, 'pass'),
    ], makeSignals(), profile);
    expect(r.topGaps.map(c => c.id)).toEqual(['bigfail', 'midfail', 'smallwarn']);
  });
  it('a throwing check becomes na, never crashes the report', () => {
    const bad: CheckDef = { id: 'boom', group: 'geo', weight: 1, run: () => { throw new Error('x'); } };
    const r = runChecks([bad], makeSignals(), profile);
    expect(r.groups.geo.checks[0].status).toBe('na');
  });
  it('a throwing check records a warning on the signals object', () => {
    const bad: CheckDef = { id: 'boom', group: 'geo', weight: 1, run: () => { throw new Error('x'); } };
    const s = makeSignals();
    runChecks([bad], s, profile);
    expect(s.warnings).toContain('check failed: boom');
  });
  it('resolves fix advice for the detected platform', () => {
    const withFix: CheckDef = {
      id: 'f', group: 'onpage', weight: 1, run: () => ({ status: 'fail' }),
      fix: p => p === 'salla' ? { ar: 'من لوحة سلة', en: 'From Salla dashboard' } : { ar: 'عام', en: 'generic' },
    };
    const r = runChecks([withFix], makeSignals(), profile);
    expect(r.groups.onpage.checks[0].fix?.en).toBe('From Salla dashboard');
  });
});
