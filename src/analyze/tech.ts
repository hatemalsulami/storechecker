import type { PageSignals, TechItem } from '../types';
import { TECH_RULES, CATEGORY_ORDER, type TechRule } from './techRules';

const ID_PATTERNS: [string, RegExp][] = [
  ['Google Analytics 4', /\b(G-[A-Z0-9]{6,})\b/g],
  ['Google Tag Manager', /\b(GTM-[A-Z0-9]{4,})\b/g],
  ['Google Ads', /\b(AW-\d{6,})\b/g],
  ['Meta Pixel', /fbq\(\s*['"]init['"]\s*,\s*['"](\d{8,})['"]/g],
  ['TikTok Pixel', /ttq\.load\(\s*['"]([A-Z0-9]{8,})['"]/g],
  ['Snap Pixel', /snaptr\(\s*['"]init['"]\s*,\s*['"]([\w-]{6,})['"]/g],
];

export function extractTrackingIds(s: PageSignals): Record<string, string[]> {
  const hay = [s.inlineScriptSample, ...s.scriptSrcs].join('\n');
  const out: Record<string, string[]> = {};
  for (const [name, re] of ID_PATTERNS) {
    const found = new Set<string>();
    for (const m of hay.matchAll(re)) found.add(m[1]);
    if (found.size) out[name] = [...found];
  }
  return out;
}

type Hit = { rule: TechRule; confidence: number; evidence: string };

function matchRule(rule: TechRule, s: PageSignals): Hit | null {
  const urls = [...s.scriptSrcs, ...s.linkHrefs];
  if (rule.global && s.probe.stack?.globals.includes(rule.global))
    return { rule, confidence: 1, evidence: `window.${rule.global.replace(/\s.*/, '')} present` };
  if (rule.header) {
    const [h, re] = rule.header;
    const v = s.fetched.headers?.[h];
    if (v && re.test(v)) return { rule, confidence: 1, evidence: `${h}: ${v.slice(0, 60)}` };
  }
  if (rule.meta && rule.meta.test(s.metas['generator'] ?? ''))
    return { rule, confidence: 1, evidence: `generator: ${s.metas['generator']!.slice(0, 60)}` };
  if (rule.url) {
    const hit = urls.find(u => rule.url!.test(u));
    if (hit) return { rule, confidence: 0.9, evidence: hit.replace(/^[a-z]*\|/, '').slice(0, 80) };
  }
  if (rule.tag && s.tagNames.some(t => rule.tag!.test(t)))
    return { rule, confidence: 0.8, evidence: 'custom element present' };
  if (rule.inline && rule.inline.test(s.inlineScriptSample))
    return { rule, confidence: 0.7, evidence: 'inline script pattern' };
  return null;
}

export function analyzeTech(s: PageSignals): TechItem[] {
  const best = new Map<string, TechItem>();
  const ids = extractTrackingIds(s);

  for (const rule of TECH_RULES) {
    const hit = matchRule(rule, s);
    if (!hit) continue;
    const prev = best.get(rule.name);
    if (prev && prev.confidence >= hit.confidence) continue;
    best.set(rule.name, {
      name: rule.name,
      category: rule.category,
      version: rule.global ? s.probe.stack?.versions[rule.global] : undefined,
      confidence: hit.confidence,
      evidence: hit.evidence,
      ids: ids[rule.name],
    });
  }

  if (s.anchors.some(a => /wa\.me|api\.whatsapp\.com/.test(a.href))) {
    best.set('WhatsApp chat', {
      name: 'WhatsApp chat', category: 'chat', confidence: 0.9, evidence: 'wa.me link in page',
    });
  }
  // Ids for tools whose script wasn't matched by any rule still deserve a row.
  for (const [name, list] of Object.entries(ids)) {
    if (best.has(name)) continue;
    const known = TECH_RULES.find(r => r.name === name);
    best.set(name, {
      name, category: known?.category ?? 'analytics', confidence: 0.9,
      evidence: `tracking id in page: ${list[0]}`, ids: list,
    });
  }

  return [...best.values()].sort((a, b) =>
    CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) ||
    a.name.localeCompare(b.name));
}
