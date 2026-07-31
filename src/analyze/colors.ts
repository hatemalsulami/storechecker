import type { PageSignals, StoreProfile } from '../types';

export function analyzeColors(s: PageSignals): StoreProfile['colors'] {
  const palette: string[] = [];
  const push = (v?: string) => { if (v && !palette.includes(v)) palette.push(v); };
  // Prefer named vars that look like brand colors, then everything, then computed
  const entries = Object.entries(s.cssVars);
  for (const [k, v] of entries) if (/primary|brand|main|accent/i.test(k)) push(v);
  for (const [, v] of entries) push(v);
  for (const v of s.computedColors) push(v);
  return { primary: palette[0], palette: palette.slice(0, 6) };
}
