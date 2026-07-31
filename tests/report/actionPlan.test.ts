import { describe, it, expect } from 'vitest';
import { buildActionPlan, verdictKey } from '../../src/report/actionPlan';
import { runChecks } from '../../src/score/engine';
import { makeSignals } from '../helpers/signals';
import type { CheckDef, StoreProfile } from '../../src/types';

const profile = { detection: { platform: 'salla', confidence: 1, evidence: [] } } as unknown as StoreProfile;
const def = (id: string, group: CheckDef['group'], weight: number, status: 'pass' | 'warn' | 'fail' | 'na'): CheckDef =>
  ({ id, group, weight, run: () => ({ status }) });

describe('buildActionPlan', () => {
  it('fails before warns, weight-desc within each, pass/na excluded', () => {
    const scores = runChecks([
      def('smallfail', 'onpage', 1, 'fail'),
      def('bigwarn', 'geo', 3, 'warn'),
      def('bigfail', 'technical', 3, 'fail'),
      def('ok', 'onpage', 3, 'pass'),
      def('skip', 'structured', 3, 'na'),
      def('smallwarn', 'geo', 1, 'warn'),
    ], makeSignals(), profile);
    expect(buildActionPlan(scores).map(c => c.id))
      .toEqual(['bigfail', 'smallfail', 'bigwarn', 'smallwarn']);
  });
  it('empty when everything passes', () => {
    const scores = runChecks([def('ok', 'onpage', 1, 'pass')], makeSignals(), profile);
    expect(buildActionPlan(scores)).toEqual([]);
  });
});

describe('verdictKey', () => {
  it('maps score bands to verdict keys', () => {
    expect(verdictKey(95)).toBe('verdict_excellent');
    expect(verdictKey(90)).toBe('verdict_excellent');
    expect(verdictKey(89)).toBe('verdict_good');
    expect(verdictKey(70)).toBe('verdict_good');
    expect(verdictKey(69)).toBe('verdict_needswork');
    expect(verdictKey(50)).toBe('verdict_needswork');
    expect(verdictKey(49)).toBe('verdict_poor');
    expect(verdictKey(0)).toBe('verdict_poor');
  });
});
