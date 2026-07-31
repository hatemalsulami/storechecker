import type { Check, CheckGroup, ScoreReport } from '../types';

const GROUPS: CheckGroup[] = ['onpage', 'technical', 'structured', 'geo'];

/** All fail/warn checks across every group — fails first, then by weight desc, then id. */
export function buildActionPlan(scores: ScoreReport): Check[] {
  return GROUPS.flatMap(g => scores.groups[g].checks)
    .filter(c => c.status === 'fail' || c.status === 'warn')
    .sort((a, b) =>
      (a.status === b.status ? 0 : a.status === 'fail' ? -1 : 1) ||
      b.weight - a.weight ||
      a.id.localeCompare(b.id));
}

export type VerdictKey = 'verdict_excellent' | 'verdict_good' | 'verdict_needswork' | 'verdict_poor';

export function verdictKey(overall: number): VerdictKey {
  if (overall >= 90) return 'verdict_excellent';
  if (overall >= 70) return 'verdict_good';
  if (overall >= 50) return 'verdict_needswork';
  return 'verdict_poor';
}
