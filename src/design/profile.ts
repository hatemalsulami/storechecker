import type { DesignRaw, PageSignals, StoreProfile } from '../types';

export type TokenSource = 'extracted' | 'inferred' | 'mapped' | 'default';
export interface TokenValue { value: string | boolean; source: TokenSource; from?: string }
export interface DesignProfile {
  source: { url: string; platform: string; confidence: number };
  salla?: { themeId?: string; themeVersion?: string; instanceId?: string };
  tokens: {
    primary: TokenValue; text: TokenValue; background: TokenValue;
    isDark: TokenValue; font: TokenValue; radius: TokenValue; isRtl: TokenValue;
  };
  layout: { sections: { type: string; confidence: number }[] };
  unread: string[];
}

export function toHex(color?: string): string | null {
  if (!color) return null;
  const c = color.trim().toLowerCase();
  const hex = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})\b/);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split('').map(x => x + x).join('');
    return `#${h}`;
  }
  const rgb = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgb) {
    const [r, g, b] = [rgb[1], rgb[2], rgb[3]].map(Number);
    if ([r, g, b].some(v => v > 255)) return null;
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  }
  return null;
}

const SALLA_FONTS: [RegExp, string][] = [
  [/din/i, 'DINNextLTArabic'],
  [/ember|amazon/i, 'Amazon-Ember'],
  [/apple|-apple-system|\bsf\b|san francisco/i, 'Apple'],
  [/dubai/i, 'Dubai'],
  [/estedad/i, 'Estedad'],
];

export function mapSallaFont(family?: string): TokenValue {
  if (family) {
    for (const [re, name] of SALLA_FONTS) {
      if (re.test(family)) return { value: name, source: 'mapped', from: family };
    }
  }
  return { value: 'DINNextLTArabic', source: 'default', from: family };
}

const SHOPIFY_TYPE_MAP: [RegExp, string][] = [
  [/slideshow|slider|hero|banner/i, 'hero-slider'],
  [/product|collection/i, 'featured-products'],
  [/testimonial|review/i, 'testimonials'],
  [/video/i, 'video'],
  [/gallery|image|instagram/i, 'square-photos'],
  [/multicolumn|icon|feature/i, 'store-features'],
];

export function classifySections(raw: DesignRaw): { type: string; confidence: number }[] {
  if (raw.shopifySections.length) {
    return raw.shopifySections.map(t => {
      for (const [re, mapped] of SHOPIFY_TYPE_MAP) if (re.test(t)) return { type: mapped, confidence: 0.9 };
      return { type: t, confidence: 0.9 };
    });
  }
  const out: { type: string; confidence: number }[] = [];
  for (const d of raw.domSections) {
    if (d.hasVideo) { out.push({ type: 'video', confidence: 0.8 }); continue; }
    if (/slider|carousel|swiper|hero/i.test(d.cls) || (d.imgs >= 3 && d.nearTop)) {
      out.push({ type: 'hero-slider', confidence: /slider|carousel|swiper|hero/i.test(d.cls) ? 0.7 : 0.5 });
      continue;
    }
    if (d.hasPrice || /product/i.test(d.cls)) { out.push({ type: 'featured-products', confidence: d.hasPrice ? 0.7 : 0.5 }); continue; }
    if (/testimonial|review|quote/i.test(d.cls)) { out.push({ type: 'testimonials', confidence: 0.7 }); continue; }
    if (/gallery|photos|instagram/i.test(d.cls) || (d.imgs >= 4 && d.headings <= 1)) {
      out.push({ type: 'square-photos', confidence: 0.5 }); continue;
    }
    if (/feature|benefit|usp/i.test(d.cls)) { out.push({ type: 'store-features', confidence: 0.5 }); continue; }
    if (/link|categor/i.test(d.cls) && d.headings === 0) { out.push({ type: 'quick-links', confidence: 0.4 }); continue; }
  }
  return out;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function buildDesignProfile(s: PageSignals, p: StoreProfile): DesignProfile {
  const raw = s.designRaw;
  const sallaTheme: any = (s.probe.salla as any)?.theme;
  const assetsMatch = typeof sallaTheme?.assets === 'string'
    ? sallaTheme.assets.match(/themes\/(\d+)\/([\d.]+)/) : null;

  const tok = (name: string, value: string | boolean | null | undefined,
    source: TokenSource, fallback: TokenValue, from?: string): TokenValue =>
    value !== null && value !== undefined && value !== '' ? { value, source, ...(from ? { from } : {}) } : fallback;

  const DEF = (v: string | boolean): TokenValue => ({ value: v, source: 'default' });

  let primary: TokenValue, text: TokenValue, background: TokenValue, isDark: TokenValue, isRtl: TokenValue;

  if (sallaTheme?.color) {
    primary = tok('primary', toHex(sallaTheme.color.primary), 'extracted', DEF('#004956'));
    text = tok('text', toHex(sallaTheme.color.text), 'extracted', DEF('#111111'));
    background = tok('background', toHex(raw.bodyBg) ?? undefined, 'extracted', DEF('#ffffff'));
    isDark = typeof sallaTheme.color.is_dark === 'boolean'
      ? { value: sallaTheme.color.is_dark, source: 'extracted' } : DEF(false);
    isRtl = typeof sallaTheme.is_rtl === 'boolean'
      ? { value: sallaTheme.is_rtl, source: 'extracted' } : DEF(true);
  } else {
    const varPrimary = toHex(raw.rootVars['--color-primary']);
    primary = tok('primary', varPrimary ?? toHex(raw.buttonBg), 'extracted', DEF('#004956'));
    text = tok('text', toHex(raw.bodyColor), 'extracted', DEF('#111111'));
    background = tok('background', toHex(raw.bodyBg), 'extracted', DEF('#ffffff'));
    const bgHex = toHex(raw.bodyBg);
    isDark = bgHex
      ? { value: luminance(bgHex) < 0.5, source: 'inferred', from: `background ${bgHex}` }
      : DEF(false);
    isRtl = s.htmlDir
      ? { value: s.htmlDir === 'rtl', source: 'extracted' }
      : { value: (s.htmlLang ?? '').startsWith('ar'), source: 'inferred', from: `lang=${s.htmlLang ?? '?'}` };
  }

  const font = sallaTheme?.font?.name
    ? { value: sallaTheme.font.name as string, source: 'extracted' as TokenSource }
    : mapSallaFont(raw.rootVars['--font-main'] || raw.bodyFont || raw.headingFont);

  const radius = tok('radius', raw.buttonRadius, 'extracted', DEF('8px'));

  const tokens = { primary, text, background, isDark, font, radius, isRtl };
  const unread = Object.entries(tokens)
    .filter(([, t]) => t.source === 'inferred' || t.source === 'default')
    .map(([k]) => k);

  return {
    source: { url: s.url, platform: p.detection.platform, confidence: p.detection.confidence },
    ...(p.detection.platform === 'salla' ? {
      salla: {
        themeId: assetsMatch?.[1], themeVersion: assetsMatch?.[2],
        instanceId: sallaTheme?.name != null ? String(sallaTheme.name) : undefined,
      },
    } : {}),
    tokens,
    layout: { sections: classifySections(raw) },
    unread,
  };
}
