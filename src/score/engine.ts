import type { Check, CheckDef, CheckGroup, GroupScore, PageSignals, ScoreReport, StoreProfile } from '../types';

const CREDIT = { pass: 1, warn: 0.5, fail: 0 } as const;
const GROUPS: CheckGroup[] = ['onpage', 'technical', 'structured', 'geo'];

export function runChecks(defs: CheckDef[], s: PageSignals, p: StoreProfile): ScoreReport {
  const groups = Object.fromEntries(
    GROUPS.map(g => [g, { score: 0, applicable: false, checks: [] as Check[] }])
  ) as Record<CheckGroup, GroupScore>;

  for (const d of defs) {
    let status: Check['status'] = 'na';
    let evidence: string | undefined;
    try {
      const r = d.run(s, p);
      status = r.status;
      evidence = r.evidence;
    } catch {
      evidence = 'check failed to run';
      s.warnings.push(`check failed: ${d.id}`);
    }
    groups[d.group].checks.push({
      id: d.id, group: d.group, weight: d.weight, status, evidence,
      fix: status === 'pass' ? undefined : d.fix?.(p.detection.platform),
    });
  }

  for (const g of GROUPS) {
    const applicable = groups[g].checks.filter(c => c.status !== 'na');
    const denom = applicable.reduce((a, c) => a + c.weight, 0);
    groups[g].applicable = denom > 0;
    groups[g].score = denom
      ? Math.round((100 * applicable.reduce((a, c) => a + c.weight * CREDIT[c.status as keyof typeof CREDIT], 0)) / denom)
      : 0;
  }

  const applicableGroups = GROUPS.filter(g => groups[g].applicable);
  const overall = applicableGroups.length
    ? Math.round(applicableGroups.reduce((a, g) => a + groups[g].score, 0) / applicableGroups.length)
    : 0;

  const topGaps = GROUPS.flatMap(g => groups[g].checks)
    .filter(c => c.status === 'fail' || c.status === 'warn')
    .sort((a, b) => b.weight * (b.status === 'fail' ? 1 : 0.5) - a.weight * (a.status === 'fail' ? 1 : 0.5))
    .slice(0, 3);

  return { overall, groups, topGaps };
}
