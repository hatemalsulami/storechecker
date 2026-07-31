import type { DesignProfile } from './profile';

export const SECTION_TARGETS: Record<string, { target: string; builtin: boolean }> = {
  'hero-slider': { target: 'component-photos-slider (or custom home.enhanced-slider)', builtin: true },
  'quick-links': { target: 'custom home.main-links', builtin: false },
  'featured-products': { target: 'component-featured-products', builtin: true },
  'testimonials': { target: 'component-testimonials', builtin: true },
  'square-photos': { target: 'component-square-photos', builtin: true },
  'store-features': { target: 'component-store-features', builtin: true },
  'video': { target: 'component-youtube', builtin: true },
};

export function designProfileJson(d: DesignProfile): string {
  return JSON.stringify(d, null, 2);
}

function unreadBlock(d: DesignProfile): string {
  if (!d.unread.length) return 'All tokens were read directly from the page.';
  return `These fields were NOT read directly (inferred or defaulted) — verify them manually before trusting them:\n` +
    d.unread.map(k => {
      const t = (d.tokens as any)[k];
      return `- ${k}: ${t.value} (${t.source}${t.from ? `, from ${t.from}` : ''})`;
    }).join('\n');
}

export function claudeCodePrompt(d: DesignProfile): string {
  const t = d.tokens;

  if (d.source.platform === 'salla' && d.salla?.themeId) {
    return `# Salla store — install plan (no code needed)

The source is already a Salla store. Do NOT generate a theme — install the same one:

- Theme **${d.salla.themeId}** version **${d.salla.themeVersion ?? 'latest'}** (parsed from the theme assets URL — note: theme.name "${d.salla.instanceId ?? '?'}" is only this store's instance id, not the installable theme id).
- Primary color: ${t.primary.value} — dark mode: ${t.isDark.value ? 'yes' : 'no'} — RTL: ${t.isRtl.value ? 'yes' : 'no'}.

Install that theme, then set these colors in your theme settings (referred to by name only — no URLs):
- Primary: ${t.primary.value}
- Text: ${t.text.value}
- Font: ${t.font.value}

## What I couldn't read
${unreadBlock(d)}
`;
  }

  const sections = d.layout.sections.map(s => {
    const m = SECTION_TARGETS[s.type] ?? { target: `custom home.${s.type}`, builtin: false };
    return `| ${s.type} (${Math.round(s.confidence * 100)}%) | ${m.target} | ${m.builtin ? 'built-in — switch on by name in twilight.json' : 'custom — needs key, path, fields[] + matching .twig'} |`;
  }).join('\n');

  return `# Rebuild this design natively on Salla (theme-raed fork)

You are working in my forked theme-raed repo. Rebuild the captured design identity below as an original Salla theme. **Non-negotiable: nothing from the source store's markup, CSS, images, logo, or written copy may be reproduced — tokens and structure only.** Never invent Salla dashboard URLs or marketplace links; refer to settings by name only.

## Design profile (captured ${d.source.url}, platform: ${d.source.platform})

\`\`\`json
${designProfileJson(d)}
\`\`\`

## :root block for views/layouts/master.twig — paste as-is

\`\`\`html
<style>
:root {
  --font-main: '{{theme.font.name}}';
  --color-primary: {{ theme.color.primary }};
  --color-primary-dark: {{ theme.color.darker(0.15) }};
  --color-primary-light: {{ theme.color.lighter(0.15) }};
  --color-primary-reverse: {{ theme.color.reverse_text }};
  /* captured extras */
  --radius-base: ${t.radius.value};
}
</style>
\`\`\`

Literal values to set as theme defaults (separately from the block above):
- primary: ${t.primary.value}
- text: ${t.text.value}
- background: ${t.background.value}
- dark mode: ${t.isDark.value ? 'yes' : 'no'}
- font: ${t.font.value}${t.font.from ? ` (mapped from: ${t.font.from})` : ''}
- RTL: ${t.isRtl.value ? 'yes' : 'no'}

## Section mapping — captured → Salla target

| Captured | Salla target | Kind |
|---|---|---|
${sections}

## Instructions

Write original Twig for every custom component with a proper twilight.json field schema (key, path, fields array) so each one is editable from the merchant dashboard. Built-in features are enabled by name in twilight.json — do not re-implement them.

## What I couldn't read
${unreadBlock(d)}
`;
}
