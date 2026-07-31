// Colors in this extension can originate from a page we don't control
// (computed styles, CSS variables, JSON-LD, etc.) and end up in a
// `style={{ background: ... }}` swatch. Never interpolate an
// attacker-controlled string into inline style without validating it first —
// CSS values like `url(...)` or legacy `expression(...)` are an injection
// vector in some renderers. Only a strict, closed set of color syntaxes is
// allowed through; everything else is rejected.

const HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const NUM = String.raw`\d+(?:\.\d+)?%?`;
const RGB_RE = new RegExp(`^rgba?\\(\\s*${NUM}\\s*,\\s*${NUM}\\s*,\\s*${NUM}\\s*(?:,\\s*${NUM}\\s*)?\\)$`, 'i');
const HSL_RE = new RegExp(`^hsla?\\(\\s*${NUM}\\s*,\\s*${NUM}\\s*,\\s*${NUM}\\s*(?:,\\s*${NUM}\\s*)?\\)$`, 'i');

/** Returns the color unchanged if it matches a safe, closed set of CSS color
 * syntaxes (hex, rgb/rgba, hsl/hsla with purely numeric arguments); null otherwise. */
export function safeColor(c: string): string | null {
  if (typeof c !== 'string') return null;
  const s = c.trim();
  if (!s) return null;
  if (HEX_RE.test(s) || RGB_RE.test(s) || HSL_RE.test(s)) return s;
  return null;
}
