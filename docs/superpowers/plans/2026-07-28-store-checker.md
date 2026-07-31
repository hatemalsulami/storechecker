# Store Checker Chrome Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fully client-side MV3 Chrome extension that detects a site's e-commerce platform (deep: Salla/Shopify/Zid), profiles its theme/colors/languages/currencies/tech, and scores it 0–100 across On-page SEO, Technical SEO, Structured Data, and GEO with bilingual (AR/EN) platform-aware fix advice.

**Architecture:** A content script (isolated world) collects DOM signals; a probe script (MAIN world) reads platform globals (`Salla.config.all()`, `window.Shopify`, Zid). The background service worker merges both into a `PageSignals` object, runs pure-TS detection/analysis/scoring, and stores an `AnalysisResult` in `chrome.storage.session` keyed by tab. Popup shows the verdict; a report extension page shows the full audit.

**Tech Stack:** TypeScript, Vite (custom `build.mjs` multi-pass build), Preact, Vitest (+happy-dom for DOM tests). No other runtime dependencies.

## Global Constraints

- Manifest V3. Permissions exactly: `activeTab`, `scripting`, `storage`. No host permissions.
- Fully client-side — no network calls except same-origin fetches of `/robots.txt`, `/sitemap.xml`, `/llms.txt` from the content script (5s timeout).
- Bilingual UI, Arabic default, RTL-first; every UI string exists in both `ar` and `en` dictionaries; every check fix is `{ar, en}`.
- Deep platforms: `salla`, `shopify`, `zid`. Basic detection: wordpress/woocommerce, webflow, wix, squarespace, magento, opencart, bigcommerce, plus `custom`/`unknown`.
- `content.js` and `probe.js` must be built as self-contained IIFE (they're injected as classic scripts). `background.js` is an ES module.
- Pure logic (detect/analyze/score/i18n) never touches `chrome.*` or live DOM — it operates on `PageSignals`/`StoreProfile` so it's unit-testable.
- Commit after every task. Conventional commit messages (`feat:`, `test:`, `chore:`).
- All commits end with `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.

---

### Task 1: Project scaffold and build pipeline

**Files:**
- Create: `package.json`, `tsconfig.json`, `build.mjs`, `manifest.json`, `.gitignore`, `vitest.config.ts`
- Create (placeholder entries so the build passes): `src/background.ts`, `src/content.ts`, `src/probe.ts`, `src/popup/popup.html`, `src/popup/popup.tsx`, `src/report/report.html`, `src/report/report.tsx`

**Interfaces:**
- Produces: `npm run build` → `dist/` containing `manifest.json`, `background.js` (ES module), `content.js` + `probe.js` (IIFE), `src/popup/popup.html`, `src/report/report.html`. `npm test` runs Vitest.

- [ ] **Step 1: Init package and install dev deps**

```bash
cd /Users/h.alsulami/storechecker
npm init -y
npm install -D typescript vite @preact/preset-vite vitest happy-dom @types/chrome
npm install preact
```

- [ ] **Step 2: Write config files**

`package.json` — set these fields (keep the generated rest):

```json
{
  "name": "storechecker",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "build": "node build.mjs",
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "jsxImportSource": "preact",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "types": ["chrome", "vite/client"]
  },
  "include": ["src", "tests"]
}
```

`vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'] },
});
```

`.gitignore`:

```
node_modules/
dist/
```

`manifest.json`:

```json
{
  "manifest_version": 3,
  "name": "Store Checker",
  "description": "Detect any store's platform, theme, languages, currencies — and score its SEO & AI-search readiness.",
  "version": "0.1.0",
  "default_locale": null,
  "action": { "default_popup": "src/popup/popup.html", "default_title": "Store Checker" },
  "background": { "service_worker": "background.js", "type": "module" },
  "permissions": ["activeTab", "scripting", "storage"]
}
```

Note: remove the `"default_locale": null` line entirely before saving — it is shown here only to flag that we deliberately do NOT use chrome.i18n (runtime language switching is required).

`build.mjs`:

```js
import { build } from 'vite';
import preact from '@preact/preset-vite';
import { cpSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });

// Pass 1: ES build — background + popup + report pages
await build({
  configFile: false,
  plugins: [preact()],
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    rollupOptions: {
      input: {
        background: 'src/background.ts',
        popup: 'src/popup/popup.html',
        report: 'src/report/report.html',
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});

// Pass 2 + 3: IIFE builds — content script and MAIN-world probe
for (const name of ['content', 'probe']) {
  await build({
    configFile: false,
    build: {
      outDir: 'dist',
      emptyOutDir: false,
      rollupOptions: {
        input: `src/${name}.ts`,
        output: { format: 'iife', entryFileNames: `${name}.js` },
      },
    },
  });
}

cpSync('manifest.json', 'dist/manifest.json');
console.log('Build complete → dist/');
```

- [ ] **Step 3: Write placeholder entries**

`src/background.ts`:

```ts
console.log('storechecker background loaded');
```

`src/content.ts`:

```ts
console.log('storechecker content loaded');
```

`src/probe.ts`:

```ts
console.log('storechecker probe loaded');
```

`src/popup/popup.html`:

```html
<!doctype html>
<html lang="ar" dir="rtl">
  <head><meta charset="utf-8" /><title>Store Checker</title></head>
  <body><div id="app"></div><script type="module" src="./popup.tsx"></script></body>
</html>
```

`src/popup/popup.tsx`:

```tsx
import { render } from 'preact';
render(<div>Store Checker</div>, document.getElementById('app')!);
```

`src/report/report.html` — same as popup.html but `<title>Store Checker Report</title>` and `src="./report.tsx"`.

`src/report/report.tsx`:

```tsx
import { render } from 'preact';
render(<div>Report</div>, document.getElementById('app')!);
```

- [ ] **Step 4: Verify build**

Run: `npm run build && ls dist`
Expected: `assets/ background.js content.js manifest.json probe.js src/` (popup/report html under `dist/src/...`), exit 0.

Run: `npx vitest run`
Expected: "No test files found" exit code 0 (pass `--passWithNoTests`) — add `"test": "vitest run --passWithNoTests"` to package.json scripts.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "chore: scaffold MV3 extension with vite build pipeline

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 2: Core types and test signal helper

**Files:**
- Create: `src/types.ts`, `tests/helpers/signals.ts`
- Test: `tests/types.test.ts`

**Interfaces:**
- Produces (used by every later task): all types below, and `makeSignals(partial?: Partial<PageSignals>): PageSignals`.

- [ ] **Step 1: Write `src/types.ts`** (types only — no test-first cycle for pure type declarations; the compile check is the test)

```ts
export type Platform =
  | 'salla' | 'shopify' | 'zid'
  | 'woocommerce' | 'wordpress' | 'webflow' | 'wix' | 'squarespace'
  | 'magento' | 'opencart' | 'bigcommerce' | 'custom' | 'unknown';

export interface Evidence { label: string; value: string }

export interface Detection {
  platform: Platform;
  confidence: number; // 0..1
  evidence: Evidence[];
}

export interface ProbeData {
  salla?: Record<string, any> | null;
  shopify?: { global?: Record<string, any>; meta?: Record<string, any> | null } | null;
  zid?: Record<string, any> | null;
}

export interface PageSignals {
  url: string;
  https: boolean;
  htmlLang?: string;
  htmlDir?: string;
  htmlAttrs: Record<string, string>;
  title?: string;
  metas: Record<string, string>;        // lowercased name/property -> content
  scriptSrcs: string[];
  linkHrefs: string[];                  // rel/href pairs flattened as "rel|href"
  hreflangs: { lang: string; href: string }[];
  inlineScriptSample: string;           // first ~20KB of inline script text
  jsonLd: unknown[];
  headings: number[];                   // document order, e.g. [1,2,2,3]
  images: { total: number; withAlt: number };
  anchors: { href: string; text: string }[];
  bodyText: string;                     // first ~5KB visible text
  tagNames: string[];                   // custom elements present (contain '-')
  cssVars: Record<string, string>;
  computedColors: string[];
  probe: ProbeData;
  fetched: { robots: string | null; sitemapOk: boolean | null; llms: string | null };
  warnings: string[];
}

export interface StoreProfile {
  detection: Detection;
  store: {
    name?: string; id?: string | number; url: string; country?: string;
    description?: string; social?: Record<string, string>;
    contacts?: Record<string, string>; apps?: { ios?: string; android?: string };
  };
  theme?: { name?: string; id?: string; version?: string; source?: string; isRtl?: boolean };
  colors: { primary?: string; text?: string; palette: string[]; isDark?: boolean };
  languages: { code: string; name?: string; isRtl?: boolean }[];
  currencies: { code: string; symbol?: string; isDefault?: boolean }[];
  tech: { name: string; category: 'analytics' | 'pixel' | 'chat' | 'payment' | 'cdn' | 'other' }[];
  platformExtras?: Record<string, unknown>;
}

export type CheckGroup = 'onpage' | 'technical' | 'structured' | 'geo';
export type CheckStatus = 'pass' | 'warn' | 'fail' | 'na';

export interface CheckResult { status: CheckStatus; evidence?: string }

export interface CheckDef {
  id: string;
  group: CheckGroup;
  weight: number;
  run(s: PageSignals, p: StoreProfile): CheckResult;
  fix?: (platform: Platform) => { ar: string; en: string };
}

export interface Check {
  id: string; group: CheckGroup; weight: number; status: CheckStatus;
  evidence?: string; fix?: { ar: string; en: string };
}

export interface GroupScore { score: number; applicable: boolean; checks: Check[] }

export interface ScoreReport {
  overall: number;
  groups: Record<CheckGroup, GroupScore>;
  topGaps: Check[];
}

export interface AnalysisResult {
  profile: StoreProfile;
  scores: ScoreReport;
  analyzedAt: string; // ISO
  pageUrl: string;
}
```

- [ ] **Step 2: Write `tests/helpers/signals.ts`**

```ts
import type { PageSignals } from '../../src/types';

export function makeSignals(partial: Partial<PageSignals> = {}): PageSignals {
  return {
    url: 'https://example.com/',
    https: true,
    htmlAttrs: {},
    metas: {},
    scriptSrcs: [],
    linkHrefs: [],
    hreflangs: [],
    inlineScriptSample: '',
    jsonLd: [],
    headings: [],
    images: { total: 0, withAlt: 0 },
    anchors: [],
    bodyText: '',
    tagNames: [],
    cssVars: {},
    computedColors: [],
    probe: {},
    fetched: { robots: null, sitemapOk: null, llms: null },
    warnings: [],
    ...partial,
  };
}
```

- [ ] **Step 3: Write `tests/types.test.ts` and verify**

```ts
import { describe, it, expect } from 'vitest';
import { makeSignals } from './helpers/signals';

describe('makeSignals', () => {
  it('builds a complete default PageSignals', () => {
    const s = makeSignals();
    expect(s.url).toBe('https://example.com/');
    expect(s.fetched.robots).toBeNull();
  });
  it('applies overrides', () => {
    expect(makeSignals({ title: 'x' }).title).toBe('x');
  });
});
```

Run: `npx vitest run && npx tsc --noEmit`
Expected: 2 tests PASS, tsc clean.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: core types and test signal helper

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 3: DOM signal collection (`collect.ts`)

**Files:**
- Create: `src/collect.ts`
- Test: `tests/collect.test.ts`

**Interfaces:**
- Consumes: `PageSignals` from `src/types.ts`.
- Produces: `collectSignals(doc: Document, url: string): PageSignals` (probe/fetched left empty — filled by content script later), `collectWellKnown(origin: string): Promise<PageSignals['fetched']>`.

- [ ] **Step 1: Write failing tests** — `tests/collect.test.ts` (happy-dom environment):

```ts
// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { collectSignals } from '../src/collect';

function docFrom(html: string): Document {
  const d = document.implementation.createHTMLDocument('');
  d.documentElement.innerHTML = html;
  return d;
}

describe('collectSignals', () => {
  it('collects title, lang, dir, metas', () => {
    const d = docFrom(`<head><title>متجري</title>
      <meta name="description" content="أفضل متجر">
      <meta property="og:title" content="OG"></head><body></body>`);
    d.documentElement.setAttribute('lang', 'ar');
    d.documentElement.setAttribute('dir', 'rtl');
    const s = collectSignals(d, 'https://shop.example/');
    expect(s.title).toBe('متجري');
    expect(s.htmlLang).toBe('ar');
    expect(s.htmlDir).toBe('rtl');
    expect(s.metas['description']).toBe('أفضل متجر');
    expect(s.metas['og:title']).toBe('OG');
    expect(s.https).toBe(true);
  });

  it('collects scripts, links, hreflangs, jsonld, headings, images, custom elements', () => {
    const d = docFrom(`<head>
      <link rel="canonical" href="https://shop.example/">
      <link rel="alternate" hreflang="en" href="https://shop.example/en">
      <script type="application/ld+json">{"@type":"Product"}</script>
      <script src="https://cdn.salla.sa/app.js"></script></head>
      <body><h1>Hi</h1><h3>skip</h3>
      <img src="a.jpg" alt="ok"><img src="b.jpg">
      <salla-button></salla-button>
      <a href="/faq">الأسئلة الشائعة</a></body>`);
    const s = collectSignals(d, 'http://shop.example/');
    expect(s.https).toBe(false);
    expect(s.scriptSrcs).toContain('https://cdn.salla.sa/app.js');
    expect(s.linkHrefs).toContain('canonical|https://shop.example/');
    expect(s.hreflangs).toEqual([{ lang: 'en', href: 'https://shop.example/en' }]);
    expect(s.jsonLd).toEqual([{ '@type': 'Product' }]);
    expect(s.headings).toEqual([1, 3]);
    expect(s.images).toEqual({ total: 2, withAlt: 1 });
    expect(s.tagNames).toContain('salla-button');
    expect(s.anchors.some(a => a.href === '/faq')).toBe(true);
  });

  it('tolerates malformed json-ld', () => {
    const d = docFrom(`<head><script type="application/ld+json">{bad</script></head><body></body>`);
    expect(collectSignals(d, 'https://x.example/').jsonLd).toEqual([]);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run tests/collect.test.ts`
Expected: FAIL — cannot resolve `../src/collect`.

- [ ] **Step 3: Implement `src/collect.ts`**

```ts
import type { PageSignals } from './types';

export function collectSignals(doc: Document, url: string): PageSignals {
  const html = doc.documentElement;
  const htmlAttrs: Record<string, string> = {};
  for (const a of Array.from(html.attributes)) htmlAttrs[a.name] = a.value;

  const metas: Record<string, string> = {};
  doc.querySelectorAll('meta').forEach(m => {
    const k = (m.getAttribute('name') || m.getAttribute('property') || '').toLowerCase();
    const v = m.getAttribute('content');
    if (k && v) metas[k] = v;
  });

  const jsonLd: unknown[] = [];
  doc.querySelectorAll('script[type="application/ld+json"]').forEach(s => {
    try { jsonLd.push(JSON.parse(s.textContent || '')); } catch { /* malformed — skip */ }
  });

  const scriptSrcs = Array.from(doc.querySelectorAll('script[src]'))
    .map(s => s.getAttribute('src') || '').filter(Boolean);

  const inlineScriptSample = Array.from(doc.querySelectorAll('script:not([src])'))
    .map(s => s.textContent || '').join('\n').slice(0, 20_000);

  const linkHrefs: string[] = [];
  const hreflangs: { lang: string; href: string }[] = [];
  doc.querySelectorAll('link[href]').forEach(l => {
    const rel = (l.getAttribute('rel') || '').toLowerCase();
    const href = l.getAttribute('href') || '';
    linkHrefs.push(`${rel}|${href}`);
    const hl = l.getAttribute('hreflang');
    if (rel === 'alternate' && hl) hreflangs.push({ lang: hl, href });
  });

  const headings = Array.from(doc.querySelectorAll('h1,h2,h3,h4,h5,h6'))
    .map(h => Number(h.tagName[1]));

  const imgs = Array.from(doc.querySelectorAll('img'));
  const images = {
    total: imgs.length,
    withAlt: imgs.filter(i => (i.getAttribute('alt') || '').trim().length > 0).length,
  };

  const anchors = Array.from(doc.querySelectorAll('a[href]')).slice(0, 500)
    .map(a => ({ href: a.getAttribute('href') || '', text: (a.textContent || '').trim().slice(0, 80) }));

  const tagNames = Array.from(new Set(
    Array.from(doc.querySelectorAll('*')).map(e => e.tagName.toLowerCase()).filter(t => t.includes('-'))
  ));

  return {
    url,
    https: url.startsWith('https:'),
    htmlLang: html.getAttribute('lang') || undefined,
    htmlDir: html.getAttribute('dir') || undefined,
    htmlAttrs,
    title: doc.querySelector('title')?.textContent?.trim() || undefined,
    metas,
    scriptSrcs,
    linkHrefs,
    hreflangs,
    inlineScriptSample,
    jsonLd,
    headings,
    images,
    anchors,
    bodyText: (doc.body?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 5_000),
    tagNames,
    cssVars: collectCssVars(doc),
    computedColors: collectComputedColors(doc),
    probe: {},
    fetched: { robots: null, sitemapOk: null, llms: null },
    warnings: [],
  };
}

const COLOR_RE = /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\()/i;

function collectCssVars(doc: Document): Record<string, string> {
  const vars: Record<string, string> = {};
  try {
    for (const sheet of Array.from(doc.styleSheets)) {
      let rules: CSSRuleList;
      try { rules = sheet.cssRules; } catch { continue; /* cross-origin */ }
      for (const rule of Array.from(rules)) {
        const st = rule as CSSStyleRule;
        if (!st.selectorText || !st.selectorText.includes(':root')) continue;
        for (let i = 0; i < st.style.length; i++) {
          const name = st.style[i];
          if (!name.startsWith('--')) continue;
          const val = st.style.getPropertyValue(name).trim();
          if (COLOR_RE.test(val)) vars[name] = val;
        }
      }
    }
  } catch { /* stylesheet APIs unavailable — fine */ }
  return vars;
}

function collectComputedColors(doc: Document): string[] {
  const out: string[] = [];
  const win = doc.defaultView;
  if (!win?.getComputedStyle) return out;
  const targets = [doc.body, doc.querySelector('header'), doc.querySelector('button'), doc.querySelector('a')];
  for (const el of targets) {
    if (!el) continue;
    try {
      const cs = win.getComputedStyle(el);
      for (const v of [cs.color, cs.backgroundColor]) {
        if (v && v !== 'rgba(0, 0, 0, 0)' && !out.includes(v)) out.push(v);
      }
    } catch { /* ignore */ }
  }
  return out.slice(0, 10);
}

export async function collectWellKnown(origin: string): Promise<PageSignals['fetched']> {
  const get = async (path: string): Promise<string | null> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5_000);
    try {
      const res = await fetch(origin + path, { signal: ctrl.signal, credentials: 'omit' });
      return res.ok ? await res.text() : null;
    } catch { return null; }
    finally { clearTimeout(timer); }
  };
  const robots = await get('/robots.txt');
  const llms = await get('/llms.txt');
  let sitemapOk: boolean | null = null;
  if (robots && /^sitemap:/im.test(robots)) sitemapOk = true;
  else sitemapOk = (await get('/sitemap.xml')) !== null;
  return { robots, sitemapOk, llms };
}
```

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/collect.test.ts`
Expected: 3 tests PASS. (happy-dom returns empty computed styles / no styleSheets — the guards make that fine.)

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: DOM signal collector with well-known file fetcher

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 4: Salla detector + extractor

**Files:**
- Create: `src/detect/salla.ts`, `tests/fixtures/salla-config.ts`
- Test: `tests/detect/salla.test.ts`

**Interfaces:**
- Consumes: `PageSignals`, `Detection`, `StoreProfile`, `makeSignals`.
- Produces: `detectSalla(s: PageSignals): Detection | null`, `extractSalla(cfg: Record<string, any>): Partial<StoreProfile>`.

- [ ] **Step 1: Write the fixture** — `tests/fixtures/salla-config.ts`, a trimmed real-shape `Salla.config.all()` payload (based on a live capture from laverne.com):

```ts
export const sallaConfig = {
  store: {
    id: 504871843,
    name: 'لافيرن - Official website',
    username: 'laverneksa',
    url: 'https://laverne.com/ar/',
    country: 'SA',
    description: '<p>لافيرن .. ان تكون مختلفاً</p>',
    contacts: { whatsapp: '+966920029219', email: 'SUPPORT@LAVERNEKSA.COM' },
    social: { instagram: 'https://www.instagram.com/laverneksa', twitter: 'https://twitter.com/laverne' },
    apps: { appstore: 'https://apps.apple.com/qa/app/x', googleplay: 'https://play.google.com/store/apps/details?id=x' },
    features: ['loyalty-system-v2', 'guest-checkout', 'buy_as_gift'],
    meta: { title: 'لافيرن - أن تكون مختلفا', description: 'وصف المتجر', keywords: 'عطور' },
  },
  theme: {
    name: '632105401',
    is_rtl: true,
    color: { primary: '#000000', text: '#ffffff', is_dark: true },
    twilight: { version: '2.14.522' },
  },
  languages: {
    AR: { name: 'العربية', code: 'ar', is_rtl: true },
    EN: { name: 'English', code: 'en', is_rtl: false },
  },
  currencies: {
    SAR: { name: 'ريال سعودي', code: 'SAR', symbol: 'ر.س', amount: 1 },
    USD: { name: 'دولار أمريكي', code: 'USD', symbol: '$', amount: 0.266831 },
  },
  page: { id: null, slug: 'index', title: 'الرئيسية' },
};
```

- [ ] **Step 2: Write failing tests** — `tests/detect/salla.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { detectSalla, extractSalla } from '../../src/detect/salla';
import { makeSignals } from '../helpers/signals';
import { sallaConfig } from '../fixtures/salla-config';

describe('detectSalla', () => {
  it('returns confidence 1 when probe config exists', () => {
    const d = detectSalla(makeSignals({ probe: { salla: sallaConfig } }));
    expect(d?.platform).toBe('salla');
    expect(d?.confidence).toBe(1);
    expect(d?.evidence.length).toBeGreaterThan(0);
  });
  it('detects from CDN + custom elements without probe', () => {
    const d = detectSalla(makeSignals({
      scriptSrcs: ['https://cdn.assets.salla.network/themes/x/app.js'],
      tagNames: ['salla-button'],
    }));
    expect(d?.platform).toBe('salla');
    expect(d!.confidence).toBeGreaterThanOrEqual(0.7);
    expect(d!.confidence).toBeLessThan(1);
  });
  it('returns null with no salla signals', () => {
    expect(detectSalla(makeSignals())).toBeNull();
  });
});

describe('extractSalla', () => {
  it('maps store, theme, colors, languages, currencies', () => {
    const p = extractSalla(sallaConfig);
    expect(p.store?.name).toBe('لافيرن - Official website');
    expect(p.store?.description).toBe('لافيرن .. ان تكون مختلفاً'); // html stripped
    expect(p.theme?.version).toBe('2.14.522');
    expect(p.theme?.isRtl).toBe(true);
    expect(p.colors?.primary).toBe('#000000');
    expect(p.colors?.isDark).toBe(true);
    expect(p.languages).toEqual([
      { code: 'ar', name: 'العربية', isRtl: true },
      { code: 'en', name: 'English', isRtl: false },
    ]);
    expect(p.currencies).toContainEqual({ code: 'SAR', symbol: 'ر.س', isDefault: true });
    expect(p.currencies).toContainEqual({ code: 'USD', symbol: '$', isDefault: false });
  });
  it('survives empty config', () => {
    const p = extractSalla({});
    expect(p.languages).toEqual([]);
    expect(p.currencies).toEqual([]);
  });
});
```

- [ ] **Step 3: Run to verify failure**

Run: `npx vitest run tests/detect/salla.test.ts` — Expected: FAIL (module not found).

- [ ] **Step 4: Implement `src/detect/salla.ts`**

```ts
import type { Detection, Evidence, PageSignals, StoreProfile } from '../types';

const SALLA_CDN = /cdn\.(salla\.sa|assets\.salla\.network|salla\.network|files\.salla\.network)/;

export function detectSalla(s: PageSignals): Detection | null {
  const evidence: Evidence[] = [];
  if (s.probe.salla) evidence.push({ label: 'Config object', value: 'window.Salla.config.all() readable' });
  if (s.scriptSrcs.some(u => SALLA_CDN.test(u)) || s.linkHrefs.some(u => SALLA_CDN.test(u)))
    evidence.push({ label: 'Salla CDN', value: 'assets served from Salla CDN' });
  const sallaTags = s.tagNames.filter(t => t.startsWith('salla-'));
  if (sallaTags.length) evidence.push({ label: 'Twilight components', value: sallaTags.slice(0, 5).join(', ') });
  if (/salla\.config|twilight/i.test(s.inlineScriptSample))
    evidence.push({ label: 'Inline script', value: 'Salla/Twilight bootstrap code' });
  if (!evidence.length) return null;
  const confidence = s.probe.salla ? 1 : Math.min(0.5 + 0.2 * evidence.length, 0.9);
  return { platform: 'salla', confidence, evidence };
}

function stripHtml(html?: string): string | undefined {
  return html ? html.replace(/<[^>]*>/g, '').trim() || undefined : undefined;
}

export function extractSalla(cfg: Record<string, any>): Partial<StoreProfile> {
  const store = cfg.store ?? {};
  const theme = cfg.theme ?? {};
  const color = theme.color ?? {};
  return {
    store: {
      name: store.name, id: store.id, url: store.url ?? '',
      country: store.country, description: stripHtml(store.description),
      social: store.social, contacts: store.contacts,
      apps: store.apps ? { ios: store.apps.appstore, android: store.apps.googleplay } : undefined,
    },
    theme: {
      name: theme.name, version: theme.twilight?.version,
      isRtl: theme.is_rtl, source: 'Salla (Twilight)',
    },
    colors: {
      primary: color.primary, text: color.text, isDark: color.is_dark,
      palette: [color.primary, color.text].filter(Boolean) as string[],
    },
    languages: Object.values(cfg.languages ?? {}).map((l: any) => ({
      code: l.code, name: l.name, isRtl: !!l.is_rtl,
    })),
    currencies: Object.values(cfg.currencies ?? {}).map((c: any) => ({
      code: c.code, symbol: c.symbol, isDefault: c.amount === 1,
    })),
    platformExtras: {
      features: store.features, username: store.username,
      meta: store.meta, page: cfg.page,
    },
  };
}
```

- [ ] **Step 5: Run tests to verify pass**

Run: `npx vitest run tests/detect/salla.test.ts` — Expected: 5 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: Salla detector and config extractor

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 5: Shopify detector + extractor + theme table

**Files:**
- Create: `src/detect/shopify.ts`, `src/detect/shopifyThemes.ts`
- Test: `tests/detect/shopify.test.ts`

**Interfaces:**
- Produces: `detectShopify(s: PageSignals): Detection | null`, `extractShopify(probe: NonNullable<ProbeData['shopify']>): Partial<StoreProfile>`, `SHOPIFY_THEMES: Record<number, string>`.

- [ ] **Step 1: Write failing tests** — `tests/detect/shopify.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { detectShopify, extractShopify } from '../../src/detect/shopify';
import { makeSignals } from '../helpers/signals';

const probe = {
  global: {
    shop: 'cool-store.myshopify.com',
    theme: { name: 'Dawn', id: 128755464321, theme_store_id: 887, role: 'main' },
    currency: { active: 'SAR', rate: '1.0' },
    locale: 'ar',
    country: 'SA',
  },
  meta: { page: { pageType: 'home' } },
};

describe('detectShopify', () => {
  it('confidence 1 with window.Shopify present', () => {
    const d = detectShopify(makeSignals({ probe: { shopify: probe } }));
    expect(d?.platform).toBe('shopify');
    expect(d?.confidence).toBe(1);
  });
  it('detects from cdn.shopify.com without probe', () => {
    const d = detectShopify(makeSignals({ scriptSrcs: ['https://cdn.shopify.com/s/files/1/1/t.js'] }));
    expect(d?.platform).toBe('shopify');
    expect(d!.confidence).toBeLessThan(1);
  });
  it('null without signals', () => {
    expect(detectShopify(makeSignals())).toBeNull();
  });
});

describe('extractShopify', () => {
  it('maps shop, theme (named via theme store id), locale, currency', () => {
    const p = extractShopify(probe);
    expect(p.store?.id).toBe('cool-store.myshopify.com');
    expect(p.theme?.name).toBe('Dawn');
    expect(p.theme?.source).toBe('Shopify Theme Store');
    expect(p.languages).toEqual([{ code: 'ar' }]);
    expect(p.currencies).toEqual([{ code: 'SAR', isDefault: true }]);
  });
  it('falls back to raw theme name for unknown theme_store_id', () => {
    const p = extractShopify({ global: { theme: { name: 'my-custom', id: 5, theme_store_id: null } } });
    expect(p.theme?.name).toBe('my-custom');
    expect(p.theme?.source).toBe('Custom / unlisted');
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/detect/shopify.test.ts` → FAIL (module not found).

- [ ] **Step 3: Implement**

`src/detect/shopifyThemes.ts` — seeded lookup of well-known Theme Store ids (extendable data file; unknown ids fall back to the raw name so wrong-id risk is nil):

```ts
// theme_store_id -> official Shopify Theme Store name. Extend freely.
export const SHOPIFY_THEMES: Record<number, string> = {
  887: 'Dawn',
  796: 'Debut',
  730: 'Brooklyn',
  578: 'Supply',
  380: 'Minimal',
  775: 'Venture',
  885: 'Express',
  856: 'Impulse',
  857: 'Prestige',
  838: 'Turbo',
};
```

`src/detect/shopify.ts`:

```ts
import type { Detection, Evidence, PageSignals, ProbeData, StoreProfile } from '../types';
import { SHOPIFY_THEMES } from './shopifyThemes';

export function detectShopify(s: PageSignals): Detection | null {
  const evidence: Evidence[] = [];
  const g = s.probe.shopify?.global;
  if (g?.shop) evidence.push({ label: 'Config object', value: `window.Shopify (${g.shop})` });
  else if (s.probe.shopify) evidence.push({ label: 'Config object', value: 'window.Shopify present' });
  if (s.scriptSrcs.some(u => u.includes('cdn.shopify.com')) || s.linkHrefs.some(u => u.includes('cdn.shopify.com')))
    evidence.push({ label: 'Shopify CDN', value: 'assets from cdn.shopify.com' });
  if (s.scriptSrcs.some(u => u.includes('/cdn/shop/')) || s.linkHrefs.some(u => u.includes('/cdn/shop/')))
    evidence.push({ label: 'Shopify paths', value: '/cdn/shop/ asset paths' });
  if (/Shopify\.theme|ShopifyAnalytics/.test(s.inlineScriptSample))
    evidence.push({ label: 'Inline script', value: 'Shopify bootstrap code' });
  if (!evidence.length) return null;
  const confidence = s.probe.shopify ? 1 : Math.min(0.5 + 0.2 * evidence.length, 0.9);
  return { platform: 'shopify', confidence, evidence };
}

export function extractShopify(probe: NonNullable<ProbeData['shopify']>): Partial<StoreProfile> {
  const g: any = probe.global ?? {};
  const theme = g.theme ?? {};
  const storeId: number | null = theme.theme_store_id ?? null;
  const named = storeId != null ? SHOPIFY_THEMES[storeId] : undefined;
  return {
    store: { id: g.shop, url: g.shop ? `https://${g.shop}` : '', country: g.country },
    theme: {
      name: named ?? theme.name,
      id: theme.id != null ? String(theme.id) : undefined,
      source: storeId != null ? 'Shopify Theme Store' : 'Custom / unlisted',
    },
    colors: { palette: [] },
    languages: g.locale ? [{ code: g.locale }] : [],
    currencies: g.currency?.active ? [{ code: g.currency.active, isDefault: true }] : [],
    platformExtras: { themeStoreId: storeId, themeRole: theme.role, analyticsMeta: probe.meta ?? undefined },
  };
}
```

- [ ] **Step 4: Run tests** — `npx vitest run tests/detect/shopify.test.ts` → 5 PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: Shopify detector, extractor and theme store lookup

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 6: Zid detector + extractor

**Files:**
- Create: `src/detect/zid.ts`
- Test: `tests/detect/zid.test.ts`

**Interfaces:**
- Produces: `detectZid(s: PageSignals): Detection | null`, `extractZid(probe: Record<string, any>): Partial<StoreProfile>`.

- [ ] **Step 1: Write failing tests** — `tests/detect/zid.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { detectZid, extractZid } from '../../src/detect/zid';
import { makeSignals } from '../helpers/signals';

describe('detectZid', () => {
  it('confidence 1 with zid probe data', () => {
    const d = detectZid(makeSignals({ probe: { zid: { storeId: 123 } } }));
    expect(d?.platform).toBe('zid');
    expect(d?.confidence).toBe(1);
  });
  it('detects from zid asset domains', () => {
    const d = detectZid(makeSignals({
      scriptSrcs: ['https://media.zid.store/theme/app.js'],
      linkHrefs: ['stylesheet|https://media.zid.store/css/main.css'],
    }));
    expect(d?.platform).toBe('zid');
    expect(d!.confidence).toBeLessThan(1);
  });
  it('detects from api.zid.sa references in inline scripts', () => {
    const d = detectZid(makeSignals({ inlineScriptSample: 'fetch("https://api.zid.sa/v1/products")' }));
    expect(d?.platform).toBe('zid');
  });
  it('null without signals', () => {
    expect(detectZid(makeSignals())).toBeNull();
  });
});

describe('extractZid', () => {
  it('maps whatever probe fields exist and labels the rest honestly', () => {
    const p = extractZid({ storeId: 123, store: { name: 'متجر زد' } });
    expect(p.store?.id).toBe(123);
    expect(p.store?.name).toBe('متجر زد');
  });
  it('survives empty probe', () => {
    expect(extractZid({}).store?.id).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/detect/zid.test.ts` → FAIL.

- [ ] **Step 3: Implement `src/detect/zid.ts`**

```ts
import type { Detection, Evidence, PageSignals, StoreProfile } from '../types';

const ZID_ASSET = /(\.|\/\/)(zid\.store|zid\.sa)\//;

export function detectZid(s: PageSignals): Detection | null {
  const evidence: Evidence[] = [];
  if (s.probe.zid && Object.keys(s.probe.zid).length)
    evidence.push({ label: 'Config object', value: 'Zid page globals readable' });
  if (s.scriptSrcs.some(u => ZID_ASSET.test(u)) || s.linkHrefs.some(u => ZID_ASSET.test(u)))
    evidence.push({ label: 'Zid CDN', value: 'assets from zid.store / zid.sa' });
  if (/api\.zid\.sa/.test(s.inlineScriptSample))
    evidence.push({ label: 'Zid API', value: 'api.zid.sa referenced in page scripts' });
  if (!evidence.length) return null;
  const confidence = s.probe.zid && Object.keys(s.probe.zid).length ? 1 : Math.min(0.5 + 0.2 * evidence.length, 0.9);
  return { platform: 'zid', confidence, evidence };
}

// Zid exposes less than Salla/Shopify: map what exists, never guess.
export function extractZid(probe: Record<string, any>): Partial<StoreProfile> {
  const store = probe.store ?? {};
  return {
    store: {
      name: store.name ?? probe.storeName,
      id: probe.storeId ?? store.id,
      url: store.url ?? '',
    },
    colors: { palette: [] },
    languages: [],
    currencies: store.currency ? [{ code: store.currency, isDefault: true }] : [],
    platformExtras: { raw: probe },
  };
}
```

- [ ] **Step 4: Run tests** — `npx vitest run tests/detect/zid.test.ts` → 6 PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: Zid detector and extractor

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 7: Basic platform detectors + resolution

**Files:**
- Create: `src/detect/basic.ts`, `src/detect/resolve.ts`
- Test: `tests/detect/basic.test.ts`, `tests/detect/resolve.test.ts`

**Interfaces:**
- Produces: `basicDetectors: ((s: PageSignals) => Detection | null)[]` and `resolveDetection(s: PageSignals): Detection`. `resolveDetection` is the single entry point the background worker uses.

- [ ] **Step 1: Write failing tests** — `tests/detect/basic.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { resolveDetection } from '../../src/detect/resolve';
import { makeSignals } from '../helpers/signals';

const cases: [string, Parameters<typeof makeSignals>[0], string][] = [
  ['wordpress via generator', { metas: { generator: 'WordPress 6.5' } }, 'wordpress'],
  ['woocommerce via wp + woo assets', {
    metas: { generator: 'WooCommerce 8.0' },
    scriptSrcs: ['/wp-content/plugins/woocommerce/assets/js/cart.js'],
  }, 'woocommerce'],
  ['webflow via data-wf-site', { htmlAttrs: { 'data-wf-site': 'abc123' } }, 'webflow'],
  ['wix via static.parastorage.com', { scriptSrcs: ['https://static.parastorage.com/x.js'] }, 'wix'],
  ['squarespace via generator', { metas: { generator: 'Squarespace' } }, 'squarespace'],
  ['magento via mage-init', { inlineScriptSample: 'data-mage-init Magento_Theme' }, 'magento'],
  ['opencart via route anchors', { anchors: [{ href: 'index.php?route=product/category', text: 'x' }] }, 'opencart'],
  ['bigcommerce via cdn11', { scriptSrcs: ['https://cdn11.bigcommerce.com/s-1/x.js'] }, 'bigcommerce'],
];

describe('basic detectors via resolveDetection', () => {
  for (const [name, partial, expected] of cases) {
    it(name, () => {
      expect(resolveDetection(makeSignals(partial)).platform).toBe(expected);
    });
  }
});
```

`tests/detect/resolve.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { resolveDetection } from '../../src/detect/resolve';
import { makeSignals } from '../helpers/signals';
import { sallaConfig } from '../fixtures/salla-config';

describe('resolveDetection', () => {
  it('deep platform wins over basic fingerprints', () => {
    const s = makeSignals({
      probe: { salla: sallaConfig },
      metas: { generator: 'WordPress 6.5' }, // conflicting noise
    });
    expect(resolveDetection(s).platform).toBe('salla');
  });
  it('custom when commerce signals but no platform match', () => {
    const s = makeSignals({
      jsonLd: [{ '@type': 'Product', name: 'x' }],
      anchors: [{ href: '/cart', text: 'السلة' }],
    });
    expect(resolveDetection(s).platform).toBe('custom');
  });
  it('unknown when nothing matches', () => {
    const d = resolveDetection(makeSignals());
    expect(d.platform).toBe('unknown');
    expect(d.confidence).toBe(0);
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/detect/` → new files FAIL.

- [ ] **Step 3: Implement**

`src/detect/basic.ts`:

```ts
import type { Detection, PageSignals } from '../types';

type Rule = {
  platform: Detection['platform'];
  test: (s: PageSignals) => string | null; // evidence value or null
};

const gen = (s: PageSignals) => (s.metas['generator'] || '');
const anySrc = (s: PageSignals, re: RegExp) =>
  s.scriptSrcs.some(u => re.test(u)) || s.linkHrefs.some(u => re.test(u));

const rules: Rule[] = [
  {
    platform: 'woocommerce',
    test: s => /woocommerce/i.test(gen(s)) || anySrc(s, /wp-content\/plugins\/woocommerce/)
      ? 'WooCommerce assets / generator tag' : null,
  },
  {
    platform: 'wordpress',
    test: s => /wordpress/i.test(gen(s)) || anySrc(s, /\/wp-(content|includes)\//)
      ? 'WordPress generator tag / wp-content assets' : null,
  },
  {
    platform: 'webflow',
    test: s => s.htmlAttrs['data-wf-site'] ? `data-wf-site="${s.htmlAttrs['data-wf-site']}"`
      : /webflow/i.test(gen(s)) ? 'Webflow generator tag' : null,
  },
  {
    platform: 'wix',
    test: s => anySrc(s, /static\.parastorage\.com|wixstatic\.com/) || /wix\.com/i.test(gen(s))
      ? 'Wix asset domains / generator tag' : null,
  },
  {
    platform: 'squarespace',
    test: s => /squarespace/i.test(gen(s)) || anySrc(s, /squarespace\.com|sqspcdn\.com/)
      ? 'Squarespace generator tag / assets' : null,
  },
  {
    platform: 'magento',
    test: s => /magento/i.test(gen(s)) || /mage-init|Magento_/i.test(s.inlineScriptSample)
      ? 'Magento generator / mage-init markers' : null,
  },
  {
    platform: 'opencart',
    test: s => s.anchors.some(a => a.href.includes('index.php?route='))
      ? 'OpenCart route URLs' : null,
  },
  {
    platform: 'bigcommerce',
    test: s => anySrc(s, /cdn\d*\.bigcommerce\.com/) ? 'BigCommerce CDN assets' : null,
  },
];

export const basicDetectors = rules.map(r => (s: PageSignals): Detection | null => {
  const ev = r.test(s);
  return ev ? { platform: r.platform, confidence: 0.7, evidence: [{ label: 'Fingerprint', value: ev }] } : null;
});
```

`src/detect/resolve.ts`:

```ts
import type { Detection, PageSignals, Platform } from '../types';
import { detectSalla } from './salla';
import { detectShopify } from './shopify';
import { detectZid } from './zid';
import { basicDetectors } from './basic';

const PRIORITY: Platform[] = [
  'salla', 'shopify', 'zid', 'woocommerce', 'wordpress', 'webflow', 'wix',
  'squarespace', 'magento', 'opencart', 'bigcommerce', 'custom', 'unknown',
];

function hasCommerceSignals(s: PageSignals): boolean {
  const productLd = s.jsonLd.some(j => JSON.stringify(j).includes('"Product"'));
  const cartLink = s.anchors.some(a => /\/(cart|checkout)\b/i.test(a.href));
  return productLd || cartLink;
}

export function resolveDetection(s: PageSignals): Detection {
  const detectors = [detectSalla, detectShopify, detectZid, ...basicDetectors];
  const results = detectors.map(d => d(s)).filter((r): r is Detection => r !== null);
  if (!results.length) {
    return hasCommerceSignals(s)
      ? { platform: 'custom', confidence: 0.4, evidence: [{ label: 'Commerce signals', value: 'Product schema or cart links, no known platform' }] }
      : { platform: 'unknown', confidence: 0, evidence: [] };
  }
  results.sort((a, b) =>
    b.confidence - a.confidence ||
    PRIORITY.indexOf(a.platform) - PRIORITY.indexOf(b.platform));
  return results[0];
}
```

- [ ] **Step 4: Run tests** — `npx vitest run tests/detect/` → all detect tests PASS (including Tasks 4–6 suites).

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: basic platform detectors and detection resolver

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 8: Analyzers + profile builder

**Files:**
- Create: `src/analyze/colors.ts`, `src/analyze/languages.ts`, `src/analyze/currencies.ts`, `src/analyze/tech.ts`, `src/analyze/profile.ts`
- Test: `tests/analyze/profile.test.ts`, `tests/analyze/tech.test.ts`

**Interfaces:**
- Consumes: detection modules from Tasks 4–7.
- Produces: `buildProfile(s: PageSignals): StoreProfile` — the single entry point the background worker uses. Also `analyzeColors(s)`, `analyzeLanguages(s)`, `analyzeCurrencies(s)`, `analyzeTech(s)` (each takes `PageSignals`, returns its `StoreProfile` slice).

- [ ] **Step 1: Write failing tests**

`tests/analyze/tech.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { analyzeTech } from '../../src/analyze/tech';
import { makeSignals } from '../helpers/signals';

describe('analyzeTech', () => {
  it('identifies analytics, pixels and chat from script srcs', () => {
    const t = analyzeTech(makeSignals({
      scriptSrcs: [
        'https://www.googletagmanager.com/gtm.js?id=GTM-X',
        'https://connect.facebook.net/en_US/fbevents.js',
        'https://analytics.tiktok.com/i18n/pixel/events.js',
        'https://embed.tawk.to/x/default',
      ],
      anchors: [{ href: 'https://wa.me/966500000000', text: 'واتساب' }],
    }));
    const names = t.map(x => x.name);
    expect(names).toContain('Google Tag Manager');
    expect(names).toContain('Meta Pixel');
    expect(names).toContain('TikTok Pixel');
    expect(names).toContain('Tawk.to');
    expect(names).toContain('WhatsApp chat');
  });
  it('empty when nothing known', () => {
    expect(analyzeTech(makeSignals())).toEqual([]);
  });
});
```

`tests/analyze/profile.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { buildProfile } from '../../src/analyze/profile';
import { makeSignals } from '../helpers/signals';
import { sallaConfig } from '../fixtures/salla-config';

describe('buildProfile', () => {
  it('salla page: platform extractor wins, DOM fills gaps', () => {
    const p = buildProfile(makeSignals({
      url: 'https://laverne.com/ar/',
      probe: { salla: sallaConfig },
      htmlLang: 'ar',
    }));
    expect(p.detection.platform).toBe('salla');
    expect(p.store.name).toBe('لافيرن - Official website');
    expect(p.colors.primary).toBe('#000000');
    expect(p.languages.map(l => l.code)).toEqual(['ar', 'en']);
    expect(p.currencies.find(c => c.isDefault)?.code).toBe('SAR');
  });

  it('unknown platform: falls back to DOM-derived values', () => {
    const p = buildProfile(makeSignals({
      url: 'https://x.example/',
      htmlLang: 'en',
      hreflangs: [{ lang: 'ar', href: 'https://x.example/ar' }],
      cssVars: { '--primary': '#ff6600' },
      jsonLd: [{ '@type': 'Product', offers: { priceCurrency: 'USD', price: '10' } }],
    }));
    expect(p.detection.platform).toBe('custom'); // Product schema counts as commerce signal
    expect(p.languages.map(l => l.code).sort()).toEqual(['ar', 'en']);
    expect(p.colors.palette).toContain('#ff6600');
    expect(p.currencies).toEqual([{ code: 'USD', isDefault: true }]);
    expect(p.store.url).toBe('https://x.example/');
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/analyze/` → FAIL.

- [ ] **Step 3: Implement**

`src/analyze/colors.ts`:

```ts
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
```

`src/analyze/languages.ts`:

```ts
import type { PageSignals, StoreProfile } from '../types';

const RTL_LANGS = new Set(['ar', 'he', 'fa', 'ur']);

export function analyzeLanguages(s: PageSignals): StoreProfile['languages'] {
  const codes = new Map<string, { code: string; isRtl?: boolean }>();
  const add = (raw?: string) => {
    if (!raw) return;
    const code = raw.toLowerCase().split('-')[0];
    if (!code || code === 'x') return;
    if (!codes.has(code)) codes.set(code, { code, isRtl: RTL_LANGS.has(code) });
  };
  add(s.htmlLang);
  for (const h of s.hreflangs) add(h.lang);
  return [...codes.values()];
}
```

`src/analyze/currencies.ts`:

```ts
import type { PageSignals, StoreProfile } from '../types';

export function analyzeCurrencies(s: PageSignals): StoreProfile['currencies'] {
  const found = new Set<string>();
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (k === 'priceCurrency' && typeof v === 'string' && /^[A-Z]{3}$/.test(v)) found.add(v);
      else walk(v);
    }
  };
  s.jsonLd.forEach(walk);
  return [...found].map((code, i) => ({ code, isDefault: i === 0 }));
}
```

`src/analyze/tech.ts`:

```ts
import type { PageSignals, StoreProfile } from '../types';

type TechRule = { name: string; category: StoreProfile['tech'][number]['category']; re: RegExp };

const SCRIPT_RULES: TechRule[] = [
  { name: 'Google Tag Manager', category: 'analytics', re: /googletagmanager\.com/ },
  { name: 'Google Analytics 4', category: 'analytics', re: /google-analytics\.com|gtag\/js/ },
  { name: 'Meta Pixel', category: 'pixel', re: /connect\.facebook\.net/ },
  { name: 'TikTok Pixel', category: 'pixel', re: /analytics\.tiktok\.com/ },
  { name: 'Snap Pixel', category: 'pixel', re: /sc-static\.net|tr\.snapchat\.com/ },
  { name: 'Intercom', category: 'chat', re: /widget\.intercom\.io|js\.intercomcdn\.com/ },
  { name: 'Zendesk chat', category: 'chat', re: /zdassets\.com|zopim\.com/ },
  { name: 'Tidio', category: 'chat', re: /code\.tidio\.co/ },
  { name: 'Tawk.to', category: 'chat', re: /embed\.tawk\.to/ },
  { name: 'Tabby', category: 'payment', re: /checkout\.tabby\.ai|tabby\.ai/ },
  { name: 'Tamara', category: 'payment', re: /cdn\.tamara\.co|tamara\.co/ },
];

export function analyzeTech(s: PageSignals): StoreProfile['tech'] {
  const out: StoreProfile['tech'] = [];
  const all = [...s.scriptSrcs, s.inlineScriptSample];
  for (const rule of SCRIPT_RULES) {
    if (all.some(u => rule.re.test(u))) out.push({ name: rule.name, category: rule.category });
  }
  if (s.anchors.some(a => /wa\.me|api\.whatsapp\.com/.test(a.href)))
    out.push({ name: 'WhatsApp chat', category: 'chat' });
  return out;
}
```

`src/analyze/profile.ts`:

```ts
import type { PageSignals, StoreProfile } from '../types';
import { resolveDetection } from '../detect/resolve';
import { extractSalla } from '../detect/salla';
import { extractShopify } from '../detect/shopify';
import { extractZid } from '../detect/zid';
import { analyzeColors } from './colors';
import { analyzeLanguages } from './languages';
import { analyzeCurrencies } from './currencies';
import { analyzeTech } from './tech';

export function buildProfile(s: PageSignals): StoreProfile {
  const detection = resolveDetection(s);

  let extra: Partial<StoreProfile> = {};
  if (detection.platform === 'salla' && s.probe.salla) extra = extractSalla(s.probe.salla);
  else if (detection.platform === 'shopify' && s.probe.shopify) extra = extractShopify(s.probe.shopify);
  else if (detection.platform === 'zid' && s.probe.zid) extra = extractZid(s.probe.zid);

  const domColors = analyzeColors(s);
  const domLangs = analyzeLanguages(s);
  const domCurrencies = analyzeCurrencies(s);

  return {
    detection,
    store: {
      url: s.url,
      name: s.metas['og:site_name'],
      description: s.metas['description'],
      ...stripUndefined(extra.store ?? {}),
    },
    theme: extra.theme,
    colors: (extra.colors?.palette?.length ? extra.colors : domColors) as StoreProfile['colors'],
    languages: extra.languages?.length ? extra.languages : domLangs,
    currencies: extra.currencies?.length ? extra.currencies : domCurrencies,
    tech: analyzeTech(s),
    platformExtras: extra.platformExtras,
  };
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}
```

- [ ] **Step 4: Run all tests** — `npx vitest run` → all PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: analyzers and StoreProfile builder

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 9: Scoring engine core

**Files:**
- Create: `src/score/engine.ts`
- Test: `tests/score/engine.test.ts`

**Interfaces:**
- Consumes: `CheckDef`, `PageSignals`, `StoreProfile`, `ScoreReport`.
- Produces: `runChecks(defs: CheckDef[], s: PageSignals, p: StoreProfile): ScoreReport`. Credit: pass=1, warn=0.5, fail=0, na excluded. Group score = round(100 × Σ(weight×credit)/Σ(weight of applicable)). Overall = round(mean of applicable groups). `topGaps` = worst 3 non-pass checks by `weight × (fail ? 1 : 0.5)`.

- [ ] **Step 1: Write failing tests** — `tests/score/engine.test.ts`:

```ts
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
  it('resolves fix advice for the detected platform', () => {
    const withFix: CheckDef = {
      id: 'f', group: 'onpage', weight: 1, run: () => ({ status: 'fail' }),
      fix: p => p === 'salla' ? { ar: 'من لوحة سلة', en: 'From Salla dashboard' } : { ar: 'عام', en: 'generic' },
    };
    const r = runChecks([withFix], makeSignals(), profile);
    expect(r.groups.onpage.checks[0].fix?.en).toBe('From Salla dashboard');
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/score/engine.test.ts` → FAIL.

- [ ] **Step 3: Implement `src/score/engine.ts`**

```ts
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
```

- [ ] **Step 4: Run tests** — `npx vitest run tests/score/engine.test.ts` → 5 PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: rule-based scoring engine

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 10: On-page + Technical SEO checks

**Files:**
- Create: `src/score/checks/onpage.ts`, `src/score/checks/technical.ts`, `src/score/checks/index.ts`
- Test: `tests/score/onpage.test.ts`, `tests/score/technical.test.ts`

**Interfaces:**
- Produces: `onpageChecks: CheckDef[]`, `technicalChecks: CheckDef[]`, and `allChecks: CheckDef[]` from `src/score/checks/index.ts` (Task 11 appends to it; background imports only `allChecks`).

- [ ] **Step 1: Write failing tests**

`tests/score/onpage.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { onpageChecks } from '../../src/score/checks/onpage';
import { makeSignals } from '../helpers/signals';
import type { StoreProfile } from '../../src/types';

const p = { detection: { platform: 'unknown', confidence: 0, evidence: [] } } as unknown as StoreProfile;
const run = (id: string, partial: Parameters<typeof makeSignals>[0]) =>
  onpageChecks.find(c => c.id === id)!.run(makeSignals(partial), p).status;

describe('onpage checks', () => {
  it('title: fail missing, warn bad length, pass good', () => {
    expect(run('onpage.title', {})).toBe('fail');
    expect(run('onpage.title', { title: 'short' })).toBe('warn');
    expect(run('onpage.title', { title: 'متجر لافيرن للعطور الفاخرة | تسوق أونلاين' })).toBe('pass');
  });
  it('meta description: fail missing, warn bad length, pass 50-160', () => {
    expect(run('onpage.metaDescription', {})).toBe('fail');
    expect(run('onpage.metaDescription', { metas: { description: 'x'.repeat(30) } })).toBe('warn');
    expect(run('onpage.metaDescription', { metas: { description: 'x'.repeat(100) } })).toBe('pass');
  });
  it('h1: pass exactly one, fail zero, warn multiple', () => {
    expect(run('onpage.h1', { headings: [1, 2, 2] })).toBe('pass');
    expect(run('onpage.h1', { headings: [2, 3] })).toBe('fail');
    expect(run('onpage.h1', { headings: [1, 1, 2] })).toBe('warn');
  });
  it('heading order: warn on skipped level', () => {
    expect(run('onpage.headingOrder', { headings: [1, 2, 4] })).toBe('warn');
    expect(run('onpage.headingOrder', { headings: [1, 2, 3] })).toBe('pass');
    expect(run('onpage.headingOrder', { headings: [] })).toBe('na');
  });
  it('image alts: pass >=80%, warn 50-79%, fail <50%, na no images', () => {
    expect(run('onpage.imgAlt', { images: { total: 10, withAlt: 9 } })).toBe('pass');
    expect(run('onpage.imgAlt', { images: { total: 10, withAlt: 6 } })).toBe('warn');
    expect(run('onpage.imgAlt', { images: { total: 10, withAlt: 2 } })).toBe('fail');
    expect(run('onpage.imgAlt', { images: { total: 0, withAlt: 0 } })).toBe('na');
  });
  it('html lang set', () => {
    expect(run('onpage.htmlLang', { htmlLang: 'ar' })).toBe('pass');
    expect(run('onpage.htmlLang', {})).toBe('fail');
  });
  it('every non-pass onpage check carries bilingual fix advice', () => {
    for (const c of onpageChecks) {
      const fix = c.fix?.('salla');
      expect(fix?.ar, c.id).toBeTruthy();
      expect(fix?.en, c.id).toBeTruthy();
    }
  });
});
```

`tests/score/technical.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { technicalChecks } from '../../src/score/checks/technical';
import { makeSignals } from '../helpers/signals';
import type { StoreProfile } from '../../src/types';

const p = { detection: { platform: 'unknown', confidence: 0, evidence: [] } } as unknown as StoreProfile;
const run = (id: string, partial: Parameters<typeof makeSignals>[0]) =>
  technicalChecks.find(c => c.id === id)!.run(makeSignals(partial), p).status;

describe('technical checks', () => {
  it('https', () => {
    expect(run('technical.https', { https: true })).toBe('pass');
    expect(run('technical.https', { https: false })).toBe('fail');
  });
  it('robots: na unreachable, fail blocks all, pass ok', () => {
    expect(run('technical.robots', { fetched: { robots: null, sitemapOk: null, llms: null } })).toBe('na');
    expect(run('technical.robots', { fetched: { robots: 'User-agent: *\nDisallow: /', sitemapOk: null, llms: null } })).toBe('fail');
    expect(run('technical.robots', { fetched: { robots: 'User-agent: *\nDisallow:', sitemapOk: null, llms: null } })).toBe('pass');
  });
  it('sitemap', () => {
    expect(run('technical.sitemap', { fetched: { robots: null, sitemapOk: true, llms: null } })).toBe('pass');
    expect(run('technical.sitemap', { fetched: { robots: null, sitemapOk: false, llms: null } })).toBe('fail');
    expect(run('technical.sitemap', { fetched: { robots: null, sitemapOk: null, llms: null } })).toBe('na');
  });
  it('canonical present', () => {
    expect(run('technical.canonical', { linkHrefs: ['canonical|https://x.example/'] })).toBe('pass');
    expect(run('technical.canonical', {})).toBe('fail');
  });
  it('hreflang: na when single language, pass when pairs exist', () => {
    expect(run('technical.hreflang', {})).toBe('na');
    expect(run('technical.hreflang', {
      hreflangs: [{ lang: 'ar', href: '/' }, { lang: 'en', href: '/en' }],
    })).toBe('pass');
    expect(run('technical.hreflang', {
      htmlLang: 'ar',
      anchors: [{ href: '/en', text: 'English' }],
      hreflangs: [],
    })).toBe('na'); // we can't prove multilingual from one anchor — stays na
  });
  it('og tags: pass all three, warn partial, fail none', () => {
    expect(run('technical.og', { metas: { 'og:title': 'x', 'og:image': 'y', 'og:description': 'z' } })).toBe('pass');
    expect(run('technical.og', { metas: { 'og:title': 'x' } })).toBe('warn');
    expect(run('technical.og', {})).toBe('fail');
  });
  it('twitter card / favicon / viewport', () => {
    expect(run('technical.twitter', { metas: { 'twitter:card': 'summary' } })).toBe('pass');
    expect(run('technical.twitter', {})).toBe('warn');
    expect(run('technical.favicon', { linkHrefs: ['icon|/favicon.ico'] })).toBe('pass');
    expect(run('technical.favicon', {})).toBe('warn');
    expect(run('technical.viewport', { metas: { viewport: 'width=device-width' } })).toBe('pass');
    expect(run('technical.viewport', {})).toBe('fail');
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/score/` → new suites FAIL.

- [ ] **Step 3: Implement**

`src/score/checks/onpage.ts`:

```ts
import type { CheckDef } from '../../types';

const fixed = (ar: string, en: string) => () => ({ ar, en });

export const onpageChecks: CheckDef[] = [
  {
    id: 'onpage.title', group: 'onpage', weight: 2,
    run: s => !s.title
      ? { status: 'fail', evidence: 'no <title> tag' }
      : s.title.length < 15 || s.title.length > 60
        ? { status: 'warn', evidence: `title is ${s.title.length} chars` }
        : { status: 'pass', evidence: s.title.slice(0, 60) },
    fix: fixed('أضف عنوان صفحة وصفيًا بطول 15–60 حرفًا يتضمن اسم المتجر وكلماته المفتاحية.',
               'Add a descriptive page title of 15–60 characters including your store name and keywords.'),
  },
  {
    id: 'onpage.metaDescription', group: 'onpage', weight: 3,
    run: s => {
      const d = s.metas['description'];
      if (!d) return { status: 'fail', evidence: 'no meta description' };
      if (d.length < 50 || d.length > 160) return { status: 'warn', evidence: `description is ${d.length} chars` };
      return { status: 'pass' };
    },
    fix: p => p === 'salla'
      ? { ar: 'من لوحة سلة: الإعدادات ← بيانات المتجر الأساسية ← وصف المتجر (50–160 حرفًا).', en: 'Salla dashboard: Settings → Store details → store description (50–160 chars).' }
      : p === 'shopify'
        ? { ar: 'من Shopify: Online Store ← Preferences ← Meta description.', en: 'Shopify: Online Store → Preferences → Meta description.' }
        : { ar: 'أضف وسم meta description بطول 50–160 حرفًا يلخّص الصفحة.', en: 'Add a meta description of 50–160 characters summarizing the page.' },
  },
  {
    id: 'onpage.h1', group: 'onpage', weight: 2,
    run: s => {
      const h1s = s.headings.filter(h => h === 1).length;
      if (h1s === 1) return { status: 'pass' };
      if (h1s === 0) return { status: 'fail', evidence: 'no H1 on page' };
      return { status: 'warn', evidence: `${h1s} H1 tags` };
    },
    fix: fixed('اجعل للصفحة عنوان H1 واحدًا فقط يصف محتواها.', 'Give the page exactly one H1 describing its content.'),
  },
  {
    id: 'onpage.headingOrder', group: 'onpage', weight: 1,
    run: s => {
      if (!s.headings.length) return { status: 'na' };
      for (let i = 1; i < s.headings.length; i++) {
        if (s.headings[i] - s.headings[i - 1] > 1)
          return { status: 'warn', evidence: `H${s.headings[i - 1]} followed by H${s.headings[i]}` };
      }
      return { status: 'pass' };
    },
    fix: fixed('رتّب العناوين تسلسليًا دون تخطي مستويات (H2 ثم H3، لا H2 ثم H4).', 'Order headings sequentially without skipping levels (H2 then H3, not H2 then H4).'),
  },
  {
    id: 'onpage.imgAlt', group: 'onpage', weight: 2,
    run: s => {
      if (!s.images.total) return { status: 'na' };
      const ratio = s.images.withAlt / s.images.total;
      const ev = `${s.images.withAlt}/${s.images.total} images have alt text`;
      if (ratio >= 0.8) return { status: 'pass', evidence: ev };
      if (ratio >= 0.5) return { status: 'warn', evidence: ev };
      return { status: 'fail', evidence: ev };
    },
    fix: p => p === 'salla'
      ? { ar: 'أضف نصًا بديلًا لصور المنتجات من صفحة تحرير المنتج في لوحة سلة.', en: 'Add alt text to product images from the product edit page in your Salla dashboard.' }
      : { ar: 'أضف نص alt وصفيًا لكل صورة مهمة.', en: 'Add descriptive alt text to every meaningful image.' },
  },
  {
    id: 'onpage.htmlLang', group: 'onpage', weight: 1,
    run: s => s.htmlLang ? { status: 'pass', evidence: `lang="${s.htmlLang}"` } : { status: 'fail', evidence: 'no lang attribute' },
    fix: fixed('أضف السمة lang لوسم html (مثال: lang="ar").', 'Set the lang attribute on the html tag (e.g. lang="ar").'),
  },
];
```

`src/score/checks/technical.ts`:

```ts
import type { CheckDef } from '../../types';

const fixed = (ar: string, en: string) => () => ({ ar, en });

function robotsBlocksAll(robots: string): boolean {
  // crude but effective: a `User-agent: *` group containing `Disallow: /` alone
  const groups = robots.split(/\n\s*\n/);
  return groups.some(g => /user-agent:\s*\*/i.test(g) && /^\s*disallow:\s*\/\s*$/im.test(g));
}

export const technicalChecks: CheckDef[] = [
  {
    id: 'technical.https', group: 'technical', weight: 2,
    run: s => s.https ? { status: 'pass' } : { status: 'fail', evidence: 'page served over http' },
    fix: fixed('فعّل شهادة SSL ليعمل المتجر عبر https.', 'Enable SSL so the store is served over https.'),
  },
  {
    id: 'technical.robots', group: 'technical', weight: 2,
    run: s => {
      if (s.fetched.robots === null) return { status: 'na', evidence: 'robots.txt unreachable' };
      if (robotsBlocksAll(s.fetched.robots)) return { status: 'fail', evidence: 'robots.txt disallows everything' };
      return { status: 'pass' };
    },
    fix: fixed('تأكد أن robots.txt لا يمنع أرشفة المتجر بالكامل.', 'Make sure robots.txt does not block the whole store from indexing.'),
  },
  {
    id: 'technical.sitemap', group: 'technical', weight: 2,
    run: s => s.fetched.sitemapOk === null ? { status: 'na' }
      : s.fetched.sitemapOk ? { status: 'pass' } : { status: 'fail', evidence: 'no sitemap.xml found' },
    fix: fixed('وفّر خريطة موقع sitemap.xml وأشر إليها في robots.txt.', 'Provide a sitemap.xml and reference it from robots.txt.'),
  },
  {
    id: 'technical.canonical', group: 'technical', weight: 2,
    run: s => s.linkHrefs.some(l => l.startsWith('canonical|'))
      ? { status: 'pass' } : { status: 'fail', evidence: 'no canonical link' },
    fix: fixed('أضف وسم canonical لكل صفحة لتجنب المحتوى المكرر.', 'Add a canonical link tag to each page to avoid duplicate content.'),
  },
  {
    id: 'technical.hreflang', group: 'technical', weight: 1,
    run: s => {
      if (s.hreflangs.length >= 2) return { status: 'pass', evidence: s.hreflangs.map(h => h.lang).join(', ') };
      return { status: 'na', evidence: 'no multilingual alternates detected' };
    },
    fix: fixed('لمتجر متعدد اللغات أضف وسوم hreflang لكل نسخة لغوية.', 'For a multilingual store, add hreflang tags for each language version.'),
  },
  {
    id: 'technical.og', group: 'technical', weight: 2,
    run: s => {
      const have = ['og:title', 'og:image', 'og:description'].filter(k => s.metas[k]);
      if (have.length === 3) return { status: 'pass' };
      if (have.length > 0) return { status: 'warn', evidence: `has ${have.join(', ')} only` };
      return { status: 'fail', evidence: 'no Open Graph tags' };
    },
    fix: fixed('أضف وسوم Open Graph (العنوان والصورة والوصف) لتحسين المشاركة في السوشال.', 'Add Open Graph tags (title, image, description) for better social sharing.'),
  },
  {
    id: 'technical.twitter', group: 'technical', weight: 1,
    run: s => s.metas['twitter:card'] ? { status: 'pass' } : { status: 'warn', evidence: 'no twitter:card' },
    fix: fixed('أضف وسم twitter:card لعرض بطاقة غنية عند المشاركة في X.', 'Add a twitter:card meta tag for rich cards when shared on X.'),
  },
  {
    id: 'technical.favicon', group: 'technical', weight: 1,
    run: s => s.linkHrefs.some(l => /^(icon|shortcut icon|apple-touch-icon)\|/.test(l))
      ? { status: 'pass' } : { status: 'warn', evidence: 'no favicon link' },
    fix: fixed('أضف أيقونة favicon للمتجر.', 'Add a favicon for the store.'),
  },
  {
    id: 'technical.viewport', group: 'technical', weight: 1,
    run: s => s.metas['viewport'] ? { status: 'pass' } : { status: 'fail', evidence: 'no viewport meta — not mobile-friendly' },
    fix: fixed('أضف وسم viewport ليتجاوب المتجر مع الجوال.', 'Add a viewport meta tag so the store is mobile-responsive.'),
  },
];
```

`src/score/checks/index.ts`:

```ts
import type { CheckDef } from '../../types';
import { onpageChecks } from './onpage';
import { technicalChecks } from './technical';

export const allChecks: CheckDef[] = [...onpageChecks, ...technicalChecks];
```

- [ ] **Step 4: Run tests** — `npx vitest run tests/score/` → all PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: on-page and technical SEO checks

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 11: Structured Data + GEO checks

**Files:**
- Create: `src/score/checks/structured.ts`, `src/score/checks/geo.ts`
- Modify: `src/score/checks/index.ts`
- Test: `tests/score/structured.test.ts`, `tests/score/geo.test.ts`

**Interfaces:**
- Produces: `structuredChecks: CheckDef[]`, `geoChecks: CheckDef[]`; `allChecks` now includes all four groups.

- [ ] **Step 1: Write failing tests**

`tests/score/structured.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { structuredChecks } from '../../src/score/checks/structured';
import { makeSignals } from '../helpers/signals';
import type { StoreProfile } from '../../src/types';

const p = (platform = 'unknown', extras?: Record<string, unknown>) =>
  ({ detection: { platform, confidence: 0, evidence: [] }, platformExtras: extras } as unknown as StoreProfile);
const run = (id: string, partial: Parameters<typeof makeSignals>[0], prof = p()) =>
  structuredChecks.find(c => c.id === id)!.run(makeSignals(partial), prof).status;

describe('structured data checks', () => {
  it('jsonld any', () => {
    expect(run('structured.any', { jsonLd: [{ '@type': 'Thing' }] })).toBe('pass');
    expect(run('structured.any', {})).toBe('fail');
  });
  it('organization/store schema', () => {
    expect(run('structured.org', { jsonLd: [{ '@type': 'Organization', name: 'x' }] })).toBe('pass');
    expect(run('structured.org', { jsonLd: [{ '@type': 'Store', name: 'x' }] })).toBe('pass');
    expect(run('structured.org', {})).toBe('fail');
  });
  it('product: pass with offers, warn without offers, fail on product page without schema, na elsewhere', () => {
    const product = { '@type': 'Product', name: 'x', offers: { price: '10', priceCurrency: 'SAR' } };
    expect(run('structured.product', { jsonLd: [product] })).toBe('pass');
    expect(run('structured.product', { jsonLd: [{ '@type': 'Product', name: 'x' }] })).toBe('warn');
    expect(run('structured.product', { url: 'https://x.example/products/perfume' })).toBe('fail');
    expect(run('structured.product', { url: 'https://x.example/about' })).toBe('na');
  });
  it('product: salla page slug marks product pages', () => {
    const prof = p('salla', { page: { slug: 'product' } });
    expect(run('structured.product', {}, prof)).toBe('fail');
  });
  it('breadcrumbs and faq schema', () => {
    expect(run('structured.breadcrumb', { jsonLd: [{ '@type': 'BreadcrumbList' }] })).toBe('pass');
    expect(run('structured.breadcrumb', {})).toBe('warn');
    expect(run('structured.faq', { jsonLd: [{ '@type': 'FAQPage' }] })).toBe('pass');
    expect(run('structured.faq', {
      anchors: [{ href: '/faq', text: 'الأسئلة الشائعة' }],
    })).toBe('warn'); // FAQ exists but no schema
    expect(run('structured.faq', {})).toBe('na'); // no FAQ at all
  });
});
```

`tests/score/geo.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { geoChecks } from '../../src/score/checks/geo';
import { makeSignals } from '../helpers/signals';
import type { StoreProfile } from '../../src/types';

const p = { detection: { platform: 'unknown', confidence: 0, evidence: [] } } as unknown as StoreProfile;
const run = (id: string, partial: Parameters<typeof makeSignals>[0]) =>
  geoChecks.find(c => c.id === id)!.run(makeSignals(partial), p).status;
const fetched = (robots: string | null, llms: string | null = null) =>
  ({ robots, sitemapOk: null, llms });

describe('geo checks', () => {
  it('ai bots: fail when GPTBot blocked, pass when allowed/unmentioned, na without robots', () => {
    expect(run('geo.aiBots', { fetched: fetched('User-agent: GPTBot\nDisallow: /') })).toBe('fail');
    expect(run('geo.aiBots', { fetched: fetched('User-agent: *\nDisallow:') })).toBe('pass');
    expect(run('geo.aiBots', { fetched: fetched(null) })).toBe('na');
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
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/score/` → new suites FAIL.

- [ ] **Step 3: Implement**

`src/score/checks/structured.ts`:

```ts
import type { CheckDef, PageSignals, StoreProfile } from '../../types';

const fixed = (ar: string, en: string) => () => ({ ar, en });

function types(s: PageSignals): string[] {
  const out: string[] = [];
  const walk = (n: unknown) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    const t = (n as any)['@type'];
    if (typeof t === 'string') out.push(t);
    if (Array.isArray(t)) out.push(...t.filter((x): x is string => typeof x === 'string'));
    Object.values(n).forEach(walk);
  };
  s.jsonLd.forEach(walk);
  return out;
}

const FAQ_RE = /faq|الأسئلة|اسئلة|أسئلة/i;

function isProductPage(s: PageSignals, p: StoreProfile): boolean {
  const slug = (p.platformExtras as any)?.page?.slug;
  if (slug === 'product') return true;
  return /\/(products?|item|p)\//i.test(s.url);
}

export const structuredChecks: CheckDef[] = [
  {
    id: 'structured.any', group: 'structured', weight: 1,
    run: s => s.jsonLd.length ? { status: 'pass', evidence: `${s.jsonLd.length} JSON-LD block(s)` } : { status: 'fail' },
    fix: fixed('أضف بيانات منظمة JSON-LD للمتجر.', 'Add JSON-LD structured data to the store.'),
  },
  {
    id: 'structured.org', group: 'structured', weight: 2,
    run: s => types(s).some(t => ['Organization', 'Store', 'OnlineStore', 'LocalBusiness'].includes(t))
      ? { status: 'pass' } : { status: 'fail', evidence: 'no Organization/Store schema' },
    fix: fixed('أضف مخطط Organization أو Store باسم المتجر وشعاره.', 'Add an Organization or Store schema with the store name and logo.'),
  },
  {
    id: 'structured.product', group: 'structured', weight: 3,
    run: (s, p) => {
      const productNodes = s.jsonLd.filter(j => JSON.stringify(j).includes('"Product"'));
      if (productNodes.length) {
        const hasOffers = productNodes.some(j => JSON.stringify(j).includes('"offers"'));
        return hasOffers ? { status: 'pass' } : { status: 'warn', evidence: 'Product schema without offers/price' };
      }
      return isProductPage(s, p)
        ? { status: 'fail', evidence: 'product page without Product schema' }
        : { status: 'na', evidence: 'not a product page' };
    },
    fix: fixed('أضف مخطط Product مع السعر والعملة والتوفر لصفحات المنتجات.', 'Add Product schema with price, currency and availability on product pages.'),
  },
  {
    id: 'structured.breadcrumb', group: 'structured', weight: 1,
    run: s => types(s).includes('BreadcrumbList') ? { status: 'pass' } : { status: 'warn' },
    fix: fixed('أضف مخطط BreadcrumbList لمسار التنقل.', 'Add BreadcrumbList schema for navigation breadcrumbs.'),
  },
  {
    id: 'structured.faq', group: 'structured', weight: 1,
    run: s => {
      if (types(s).includes('FAQPage')) return { status: 'pass' };
      const hasFaq = s.anchors.some(a => FAQ_RE.test(a.href) || FAQ_RE.test(a.text));
      return hasFaq ? { status: 'warn', evidence: 'FAQ page exists but has no FAQPage schema' } : { status: 'na' };
    },
    fix: fixed('أضف مخطط FAQPage لصفحة الأسئلة الشائعة.', 'Add FAQPage schema to your FAQ page.'),
  },
];
```

`src/score/checks/geo.ts`:

```ts
import type { CheckDef } from '../../types';

const fixed = (ar: string, en: string) => () => ({ ar, en });

const AI_BOTS = ['GPTBot', 'PerplexityBot', 'ClaudeBot', 'Google-Extended'];
const FAQ_RE = /faq|الأسئلة|اسئلة|أسئلة/i;
const POLICY_RES = [/شحن|توصيل|shipping|delivery/i, /استرجاع|استبدال|return|refund/i, /من نحن|عن المتجر|about/i];

function botBlocked(robots: string, bot: string): boolean {
  const groups = robots.split(/\n\s*\n/);
  return groups.some(g =>
    new RegExp(`user-agent:\\s*${bot}`, 'i').test(g) && /^\s*disallow:\s*\/\s*$/im.test(g));
}

export const geoChecks: CheckDef[] = [
  {
    id: 'geo.aiBots', group: 'geo', weight: 3,
    run: s => {
      if (s.fetched.robots === null) return { status: 'na', evidence: 'robots.txt unreachable' };
      const blocked = AI_BOTS.filter(b => botBlocked(s.fetched.robots!, b));
      return blocked.length
        ? { status: 'fail', evidence: `blocked: ${blocked.join(', ')}` }
        : { status: 'pass', evidence: 'AI crawlers allowed or unmentioned' };
    },
    fix: fixed('اسمح لزواحف الذكاء الاصطناعي (GPTBot وPerplexityBot وClaudeBot) في robots.txt ليظهر متجرك في إجابات الذكاء الاصطناعي.',
               'Allow AI crawlers (GPTBot, PerplexityBot, ClaudeBot) in robots.txt so your store can appear in AI answers.'),
  },
  {
    id: 'geo.llms', group: 'geo', weight: 1,
    run: s => s.fetched.llms ? { status: 'pass' } : { status: 'warn', evidence: 'no llms.txt (emerging standard)' },
    fix: fixed('أضف ملف llms.txt يلخّص متجرك ومنتجاتك لمحركات الذكاء الاصطناعي.', 'Add an llms.txt file summarizing your store and products for AI engines.'),
  },
  {
    id: 'geo.faqPage', group: 'geo', weight: 2,
    run: s => s.anchors.some(a => FAQ_RE.test(a.href) || FAQ_RE.test(a.text))
      ? { status: 'pass' } : { status: 'fail', evidence: 'no FAQ page discoverable in navigation' },
    fix: fixed('أنشئ صفحة أسئلة شائعة واربطها في القائمة أو التذييل — إجاباتها تُقتبس في نتائج الذكاء الاصطناعي.',
               'Create an FAQ page linked from the nav or footer — its answers get cited by AI search.'),
  },
  {
    id: 'geo.policies', group: 'geo', weight: 2,
    run: s => {
      const found = POLICY_RES.filter(re => s.anchors.some(a => re.test(a.href) || re.test(a.text))).length;
      if (found >= 2) return { status: 'pass', evidence: `${found}/3 policy page types linked` };
      if (found === 1) return { status: 'warn', evidence: '1/3 policy page types linked' };
      return { status: 'fail', evidence: 'no shipping/returns/about pages discoverable' };
    },
    fix: fixed('أضف صفحات سياسة الشحن والاسترجاع ومن نحن واربطها في التذييل — تبني الثقة لدى العملاء ومحركات الذكاء الاصطناعي.',
               'Add shipping, returns and about pages linked in the footer — they build trust with customers and AI engines.'),
  },
  {
    id: 'geo.answerability', group: 'geo', weight: 2,
    run: s => s.bodyText.length >= 300
      ? { status: 'pass', evidence: `${s.bodyText.length} chars of visible text` }
      : { status: 'fail', evidence: 'page has almost no crawlable text' },
    fix: fixed('أضف فقرات نصية وصفية (وليس صورًا فقط) تشرح متجرك ومنتجاتك.', 'Add descriptive text paragraphs (not just images) explaining your store and products.'),
  },
  {
    id: 'geo.storeDescription', group: 'geo', weight: 1,
    run: s => (s.metas['description'] || '').length >= 20
      ? { status: 'pass' } : { status: 'fail', evidence: 'no meaningful store description in metadata' },
    fix: fixed('اكتب وصفًا واضحًا للمتجر في بيانات الميتا يشرح ماذا تبيع ولمن.', 'Write a clear store description in metadata explaining what you sell and for whom.'),
  },
];
```

Update `src/score/checks/index.ts`:

```ts
import type { CheckDef } from '../../types';
import { onpageChecks } from './onpage';
import { technicalChecks } from './technical';
import { structuredChecks } from './structured';
import { geoChecks } from './geo';

export const allChecks: CheckDef[] = [
  ...onpageChecks, ...technicalChecks, ...structuredChecks, ...geoChecks,
];
```

- [ ] **Step 4: Run all tests** — `npx vitest run` → all PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: structured data and GEO checks

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 12: i18n module

**Files:**
- Create: `src/i18n/ar.ts`, `src/i18n/en.ts`, `src/i18n/index.ts`
- Test: `tests/i18n.test.ts`

**Interfaces:**
- Produces: `t(key: UiKey): string`, `getLang(): 'ar' | 'en'`, `setLangValue(l)` (pure, sync), `initLang(): Promise<'ar'|'en'>` and `persistLang(l): Promise<void>` (chrome-backed, guarded for tests), `checkTitle(id: string): string` (localized names for check ids).

- [ ] **Step 1: Write failing tests** — `tests/i18n.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { ar } from '../src/i18n/ar';
import { en } from '../src/i18n/en';
import { t, setLangValue, checkTitle } from '../src/i18n';
import { allChecks } from '../src/score/checks';

describe('i18n', () => {
  it('ar and en dictionaries have identical keys', () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });
  it('t switches language', () => {
    setLangValue('ar');
    expect(t('appName')).toBe('فاحص المتاجر');
    setLangValue('en');
    expect(t('appName')).toBe('Store Checker');
  });
  it('every check id has a localized title in both languages', () => {
    for (const c of allChecks) {
      setLangValue('ar');
      expect(checkTitle(c.id), c.id).not.toBe(c.id);
      setLangValue('en');
      expect(checkTitle(c.id), c.id).not.toBe(c.id);
    }
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/i18n.test.ts` → FAIL.

- [ ] **Step 3: Implement**

`src/i18n/ar.ts` (complete UI dictionary — includes a `check.<id>` entry for every check id from Tasks 10–11):

```ts
export const ar = {
  appName: 'فاحص المتاجر',
  analyzing: 'جارٍ فحص الصفحة…',
  restricted: 'لا يمكن فحص هذه الصفحة — افتح موقع المتجر ثم أعد المحاولة.',
  error: 'تعذّر الفحص. أعد المحاولة.',
  retry: 'إعادة المحاولة',
  reanalyze: 'إعادة الفحص',
  fullReport: 'التقرير الكامل',
  platform: 'المنصة',
  unknownPlatform: 'غير معروفة',
  customPlatform: 'متجر مخصص',
  confidence: 'درجة الثقة',
  theme: 'الثيم',
  colors: 'الألوان',
  languages: 'اللغات',
  currencies: 'العملات',
  techStack: 'الأدوات المكتشفة',
  overallScore: 'التقييم العام',
  topGaps: 'أهم الفجوات',
  evidence: 'الدليل',
  howToFix: 'طريقة الإصلاح',
  storeProfile: 'ملف المتجر',
  scoreBreakdown: 'تفاصيل التقييم',
  exportPdf: 'طباعة / PDF',
  copyJson: 'نسخ JSON',
  copied: 'تم النسخ',
  noResult: 'لا توجد نتيجة — افحص صفحة من النافذة المنبثقة أولًا.',
  status_pass: 'ناجح',
  status_warn: 'تحذير',
  status_fail: 'فاشل',
  status_na: 'لا ينطبق',
  group_onpage: 'السيو داخل الصفحة',
  group_technical: 'السيو التقني',
  group_structured: 'البيانات المنظمة',
  group_geo: 'الجاهزية لبحث الذكاء الاصطناعي',
  'check.onpage.title': 'عنوان الصفحة',
  'check.onpage.metaDescription': 'وصف الميتا',
  'check.onpage.h1': 'عنوان H1',
  'check.onpage.headingOrder': 'تسلسل العناوين',
  'check.onpage.imgAlt': 'النصوص البديلة للصور',
  'check.onpage.htmlLang': 'سمة اللغة',
  'check.technical.https': 'التشفير HTTPS',
  'check.technical.robots': 'ملف robots.txt',
  'check.technical.sitemap': 'خريطة الموقع',
  'check.technical.canonical': 'الوسم Canonical',
  'check.technical.hreflang': 'وسوم Hreflang',
  'check.technical.og': 'وسوم Open Graph',
  'check.technical.twitter': 'بطاقة تويتر',
  'check.technical.favicon': 'أيقونة الموقع',
  'check.technical.viewport': 'تجاوب الجوال',
  'check.structured.any': 'وجود JSON-LD',
  'check.structured.org': 'مخطط المنظمة',
  'check.structured.product': 'مخطط المنتج',
  'check.structured.breadcrumb': 'مخطط مسار التنقل',
  'check.structured.faq': 'مخطط الأسئلة الشائعة',
  'check.geo.aiBots': 'السماح لزواحف الذكاء الاصطناعي',
  'check.geo.llms': 'ملف llms.txt',
  'check.geo.faqPage': 'صفحة الأسئلة الشائعة',
  'check.geo.policies': 'صفحات السياسات',
  'check.geo.answerability': 'قابلية الاقتباس',
  'check.geo.storeDescription': 'وصف المتجر',
} as const;
```

`src/i18n/en.ts`:

```ts
export const en = {
  appName: 'Store Checker',
  analyzing: 'Analyzing the page…',
  restricted: 'This page cannot be analyzed — open a store website and try again.',
  error: 'Analysis failed. Try again.',
  retry: 'Retry',
  reanalyze: 'Re-analyze',
  fullReport: 'Full report',
  platform: 'Platform',
  unknownPlatform: 'Unknown',
  customPlatform: 'Custom store',
  confidence: 'Confidence',
  theme: 'Theme',
  colors: 'Colors',
  languages: 'Languages',
  currencies: 'Currencies',
  techStack: 'Detected tools',
  overallScore: 'Overall score',
  topGaps: 'Top gaps',
  evidence: 'Evidence',
  howToFix: 'How to fix',
  storeProfile: 'Store profile',
  scoreBreakdown: 'Score breakdown',
  exportPdf: 'Print / PDF',
  copyJson: 'Copy JSON',
  copied: 'Copied',
  noResult: 'No result — analyze a page from the popup first.',
  status_pass: 'Pass',
  status_warn: 'Warning',
  status_fail: 'Fail',
  status_na: 'N/A',
  group_onpage: 'On-page SEO',
  group_technical: 'Technical SEO',
  group_structured: 'Structured data',
  group_geo: 'AI-search readiness',
  'check.onpage.title': 'Page title',
  'check.onpage.metaDescription': 'Meta description',
  'check.onpage.h1': 'H1 heading',
  'check.onpage.headingOrder': 'Heading order',
  'check.onpage.imgAlt': 'Image alt texts',
  'check.onpage.htmlLang': 'Language attribute',
  'check.technical.https': 'HTTPS encryption',
  'check.technical.robots': 'robots.txt',
  'check.technical.sitemap': 'Sitemap',
  'check.technical.canonical': 'Canonical tag',
  'check.technical.hreflang': 'Hreflang tags',
  'check.technical.og': 'Open Graph tags',
  'check.technical.twitter': 'Twitter card',
  'check.technical.favicon': 'Favicon',
  'check.technical.viewport': 'Mobile viewport',
  'check.structured.any': 'JSON-LD present',
  'check.structured.org': 'Organization schema',
  'check.structured.product': 'Product schema',
  'check.structured.breadcrumb': 'Breadcrumb schema',
  'check.structured.faq': 'FAQ schema',
  'check.geo.aiBots': 'AI crawlers allowed',
  'check.geo.llms': 'llms.txt file',
  'check.geo.faqPage': 'FAQ page',
  'check.geo.policies': 'Policy pages',
  'check.geo.answerability': 'Quotable content',
  'check.geo.storeDescription': 'Store description',
} as const;
```

`src/i18n/index.ts`:

```ts
import { ar } from './ar';
import { en } from './en';

export type UiKey = keyof typeof ar;
export type Lang = 'ar' | 'en';

const dicts: Record<Lang, Record<string, string>> = { ar, en };
let current: Lang = 'ar';

export const t = (key: UiKey): string => dicts[current][key] ?? key;
export const getLang = (): Lang => current;
export const setLangValue = (l: Lang): void => { current = l; };
export const checkTitle = (id: string): string => dicts[current][`check.${id}`] ?? id;

const hasChrome = typeof chrome !== 'undefined' && !!chrome.storage?.local;

export async function initLang(): Promise<Lang> {
  if (hasChrome) {
    const st = await chrome.storage.local.get('lang');
    current = st.lang === 'en' ? 'en' : 'ar';
  }
  return current;
}

export async function persistLang(l: Lang): Promise<void> {
  setLangValue(l);
  if (hasChrome) await chrome.storage.local.set({ lang: l });
}
```

- [ ] **Step 4: Run tests** — `npx vitest run tests/i18n.test.ts` → 3 PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: bilingual i18n module with check title dictionary

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 13: Probe, content script, background wiring

**Files:**
- Modify: `src/probe.ts`, `src/content.ts`, `src/background.ts` (replace placeholders)
- Test: `tests/probe-shape.test.ts` (probe logic factored into a pure function); background/content verified by build + manual smoke in Task 16.

**Interfaces:**
- Consumes: `collectSignals`, `collectWellKnown`, `buildProfile`, `runChecks`, `allChecks`.
- Produces: message protocol —
  - Popup → background: `{type: 'analyze', tabId: number}` → responds `AnalysisResult | {error: string}`.
  - Popup → background: `{type: 'open-report', tabId: number}`.
  - Content → background: `{type: 'signals', signals: PageSignals}`.
  - Storage: `chrome.storage.session` key `result:<tabId>` holds `AnalysisResult`.
  - Probe → content: `document` CustomEvent `storechecker:probe` with `detail` = JSON string of `ProbeData`.

- [ ] **Step 1: Write probe as a pure function + failing test**

`src/probe.ts`:

```ts
// Runs in the page's MAIN world. Must never throw into the page.
import type { ProbeData } from './types';

export function readPlatformGlobals(win: any): ProbeData {
  const data: ProbeData = {};
  try { data.salla = win.Salla?.config?.all?.() ?? null; } catch { data.salla = null; }
  try {
    const S = win.Shopify;
    data.shopify = S ? {
      global: { shop: S.shop, theme: S.theme, currency: S.currency, locale: S.locale, country: S.country },
      meta: win.ShopifyAnalytics?.meta ?? null,
    } : null;
  } catch { data.shopify = null; }
  try {
    const zid: Record<string, any> = {};
    if (win.zid_store_id != null) zid.storeId = win.zid_store_id;
    if (win.store_id != null && win.zid) zid.storeId = zid.storeId ?? win.store_id;
    if (win.__NUXT__?.state?.storeSettings) zid.store = win.__NUXT__.state.storeSettings;
    data.zid = Object.keys(zid).length ? zid : null;
  } catch { data.zid = null; }
  return data;
}

try {
  const data = readPlatformGlobals(window as any);
  document.dispatchEvent(new CustomEvent('storechecker:probe', { detail: JSON.stringify(data) }));
} catch { /* absolute silence in the page */ }
```

`tests/probe-shape.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { readPlatformGlobals } from '../src/probe';
import { sallaConfig } from './fixtures/salla-config';

describe('readPlatformGlobals', () => {
  it('reads Salla config via config.all()', () => {
    const d = readPlatformGlobals({ Salla: { config: { all: () => sallaConfig } } });
    expect(d.salla).toEqual(sallaConfig);
  });
  it('reads Shopify globals', () => {
    const d = readPlatformGlobals({ Shopify: { shop: 'x.myshopify.com', theme: { id: 1 } } });
    expect(d.shopify?.global?.shop).toBe('x.myshopify.com');
  });
  it('nulls for absent platforms and survives throwing getters', () => {
    const trap = new Proxy({}, { get() { throw new Error('boom'); } });
    const d = readPlatformGlobals(trap);
    expect(d.salla).toBeNull();
    expect(d.shopify).toBeNull();
    expect(d.zid).toBeNull();
  });
});
```

Run: `npx vitest run tests/probe-shape.test.ts` — first FAIL (module placeholder), then implement above, then PASS (3 tests).

Note: the probe file has top-level side effects; the test imports trigger the `document.dispatchEvent` block — it's wrapped in try/catch so it is harmless in the test environment (vitest node env has no `document`; the catch swallows it).

- [ ] **Step 2: Implement `src/content.ts`**

```ts
import { collectSignals, collectWellKnown } from './collect';
import type { ProbeData } from './types';

(() => {
  const w = window as any;
  if (w.__storecheckerRan) { w.__storecheckerRun(); return; }
  w.__storecheckerRan = true;

  let probeData: ProbeData = {};
  let probeResolve: (() => void) | null = null;

  document.addEventListener('storechecker:probe', e => {
    try { probeData = JSON.parse((e as CustomEvent).detail); } catch { /* keep {} */ }
    probeResolve?.();
  });

  const waitForProbe = () => new Promise<void>(resolve => {
    probeResolve = resolve;
    setTimeout(resolve, 1_500); // proceed without probe if it never fires
  });

  w.__storecheckerRun = async () => {
    await waitForProbe();
    const signals = collectSignals(document, location.href);
    signals.probe = probeData;
    try {
      signals.fetched = await collectWellKnown(location.origin);
    } catch (err) {
      signals.warnings.push('well-known fetch failed');
    }
    chrome.runtime.sendMessage({ type: 'signals', signals });
  };

  w.__storecheckerRun();
})();
```

- [ ] **Step 3: Implement `src/background.ts`**

```ts
import { buildProfile } from './analyze/profile';
import { runChecks } from './score/engine';
import { allChecks } from './score/checks';
import type { AnalysisResult, PageSignals } from './types';

const ANALYZE_TIMEOUT_MS = 12_000;

function waitForSignals(tabId: number): Promise<PageSignals> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.runtime.onMessage.removeListener(listener);
      reject(new Error('timeout waiting for page signals'));
    }, ANALYZE_TIMEOUT_MS);
    function listener(msg: any, sender: chrome.runtime.MessageSender) {
      if (msg?.type === 'signals' && sender.tab?.id === tabId) {
        clearTimeout(timer);
        chrome.runtime.onMessage.removeListener(listener);
        resolve(msg.signals as PageSignals);
      }
    }
    chrome.runtime.onMessage.addListener(listener);
  });
}

async function analyzeTab(tabId: number): Promise<AnalysisResult | { error: string }> {
  const tab = await chrome.tabs.get(tabId);
  if (!tab.url || !/^https?:/.test(tab.url)) return { error: 'restricted' };
  try {
    const signalsPromise = waitForSignals(tabId);
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    await chrome.scripting.executeScript({ target: { tabId }, files: ['probe.js'], world: 'MAIN' });
    const signals = await signalsPromise;
    const profile = buildProfile(signals);
    const scores = runChecks(allChecks, signals, profile);
    const result: AnalysisResult = {
      profile, scores,
      analyzedAt: new Date().toISOString(),
      pageUrl: signals.url,
    };
    await chrome.storage.session.set({ [`result:${tabId}`]: result });
    return result;
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'analysis failed' };
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'analyze') {
    analyzeTab(msg.tabId).then(sendResponse);
    return true; // async response
  }
  if (msg?.type === 'open-report') {
    chrome.tabs.create({ url: chrome.runtime.getURL(`src/report/report.html?tab=${msg.tabId}`) });
  }
  return undefined;
});
```

- [ ] **Step 4: Build + full test run**

Run: `npm run build && npx vitest run && npx tsc --noEmit`
Expected: build succeeds with `content.js`/`probe.js` as IIFE in dist, all tests PASS, tsc clean.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: probe, content script and background analysis pipeline

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 14: Popup UI

**Files:**
- Modify: `src/popup/popup.tsx`, `src/popup/popup.html`
- Create: `src/popup/popup.css`, `src/ui/Score.tsx` (shared with report)
- Test: `tests/ui/score.test.tsx`

**Interfaces:**
- Consumes: message protocol from Task 13, `t`/`initLang`/`persistLang`/`checkTitle` from i18n.
- Produces: `<ScoreBadge score={number} size={number}>` in `src/ui/Score.tsx` (SVG ring, color by band: ≥90 `#10b981`, 70–89 `#84cc16`, 50–69 `#f59e0b`, <50 `#ef4444`) — reused by the report. `gradeColor(score: number): string` exported from the same file.

- [ ] **Step 1: Write failing test** — `tests/ui/score.test.tsx`:

```tsx
// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { render } from 'preact';
import { ScoreBadge, gradeColor } from '../../src/ui/Score';

describe('ScoreBadge', () => {
  it('renders the score number', () => {
    const host = document.createElement('div');
    render(<ScoreBadge score={73} size={80} />, host);
    expect(host.textContent).toContain('73');
  });
  it('grade colors follow the bands', () => {
    expect(gradeColor(95)).toBe('#10b981');
    expect(gradeColor(75)).toBe('#84cc16');
    expect(gradeColor(55)).toBe('#f59e0b');
    expect(gradeColor(20)).toBe('#ef4444');
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/ui/score.test.tsx` → FAIL.

- [ ] **Step 3: Implement**

`src/ui/Score.tsx`:

```tsx
export function gradeColor(score: number): string {
  if (score >= 90) return '#10b981';
  if (score >= 70) return '#84cc16';
  if (score >= 50) return '#f59e0b';
  return '#ef4444';
}

export function ScoreBadge({ score, size }: { score: number; size: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const color = gradeColor(score);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`score ${score}`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e5e7eb" stroke-width="6" />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} stroke-width="6"
        stroke-dasharray={`${(c * score) / 100} ${c}`} stroke-linecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle"
        font-size={size / 3} font-weight="700" fill={color}>{score}</text>
    </svg>
  );
}
```

`src/popup/popup.tsx`:

```tsx
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { t, initLang, persistLang, getLang, checkTitle, type Lang } from '../i18n';
import { ScoreBadge } from '../ui/Score';
import type { AnalysisResult } from '../types';
import './popup.css';

type State = 'loading' | 'done' | 'restricted' | 'error';

const PLATFORM_LABELS: Record<string, string> = {
  salla: 'Salla — سلة', shopify: 'Shopify', zid: 'Zid — زد',
  woocommerce: 'WooCommerce', wordpress: 'WordPress', webflow: 'Webflow',
  wix: 'Wix', squarespace: 'Squarespace', magento: 'Magento',
  opencart: 'OpenCart', bigcommerce: 'BigCommerce',
};

function App() {
  const [state, setState] = useState<State>('loading');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [tabId, setTabId] = useState<number | null>(null);
  const [, bump] = useState(0);

  const applyDir = () => { document.documentElement.dir = getLang() === 'ar' ? 'rtl' : 'ltr'; };

  useEffect(() => { initLang().then(() => { applyDir(); bump(x => x + 1); analyze(); }); }, []);

  async function analyze() {
    setState('loading');
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !/^https?:/.test(tab.url || '')) { setState('restricted'); return; }
    setTabId(tab.id);
    try {
      const res = await chrome.runtime.sendMessage({ type: 'analyze', tabId: tab.id });
      if (!res || res.error) setState(res?.error === 'restricted' ? 'restricted' : 'error');
      else { setResult(res); setState('done'); }
    } catch { setState('error'); }
  }

  async function toggleLang() {
    await persistLang(getLang() === 'ar' ? 'en' : 'ar');
    applyDir(); bump(x => x + 1);
  }

  const p = result?.profile;
  const platformLabel = p
    ? p.detection.platform === 'unknown' ? t('unknownPlatform')
      : p.detection.platform === 'custom' ? t('customPlatform')
      : PLATFORM_LABELS[p.detection.platform] ?? p.detection.platform
    : '';

  return (
    <div class="popup">
      <header>
        <h1>{t('appName')}</h1>
        <button class="lang" onClick={toggleLang}>{getLang() === 'ar' ? 'EN' : 'ع'}</button>
      </header>

      {state === 'loading' && <p class="msg">{t('analyzing')}</p>}
      {state === 'restricted' && <p class="msg">{t('restricted')}</p>}
      {state === 'error' && <p class="msg">{t('error')} <button onClick={analyze}>{t('retry')}</button></p>}

      {state === 'done' && result && p && (
        <main>
          <div class="verdict">
            <div>
              <div class="platform">{platformLabel}</div>
              {p.store.name && <div class="store-name">{p.store.name}</div>}
              {p.theme?.name && <div class="theme">{t('theme')}: {p.theme.name}</div>}
              <div class="swatches">
                {p.colors.palette.slice(0, 5).map(c => <span class="swatch" style={{ background: c }} title={c} />)}
              </div>
            </div>
            <ScoreBadge score={result.scores.overall} size={84} />
          </div>

          {result.scores.topGaps.length > 0 && (
            <section>
              <h2>{t('topGaps')}</h2>
              <ul class="gaps">
                {result.scores.topGaps.map(g => (
                  <li class={g.status}>{checkTitle(g.id)}</li>
                ))}
              </ul>
            </section>
          )}

          <button class="primary" onClick={() => tabId && chrome.runtime.sendMessage({ type: 'open-report', tabId })}>
            {t('fullReport')}
          </button>
          <button class="secondary" onClick={analyze}>{t('reanalyze')}</button>
        </main>
      )}
    </div>
  );
}

render(<App />, document.getElementById('app')!);
```

`src/popup/popup.css` (complete, minimal):

```css
* { box-sizing: border-box; margin: 0; }
body { width: 380px; font-family: system-ui, 'Segoe UI', Tahoma, sans-serif; color: #111827; }
.popup { padding: 12px; }
header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
h1 { font-size: 16px; }
h2 { font-size: 13px; margin: 8px 0 4px; color: #6b7280; }
.lang { border: 1px solid #d1d5db; background: #fff; border-radius: 6px; padding: 2px 8px; cursor: pointer; }
.msg { padding: 24px 8px; text-align: center; color: #6b7280; }
.verdict { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.platform { font-size: 15px; font-weight: 700; }
.store-name { font-size: 13px; color: #374151; margin-top: 2px; }
.theme { font-size: 12px; color: #6b7280; margin-top: 2px; }
.swatches { display: flex; gap: 4px; margin-top: 6px; }
.swatch { width: 18px; height: 18px; border-radius: 4px; border: 1px solid #e5e7eb; display: inline-block; }
.gaps { list-style: none; padding: 0; }
.gaps li { padding: 5px 8px; border-radius: 6px; margin-bottom: 4px; font-size: 13px; background: #fef2f2; }
.gaps li.warn { background: #fffbeb; }
.primary { width: 100%; margin-top: 10px; padding: 9px; border: 0; border-radius: 8px;
  background: #004956; color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; }
.primary:hover { background: #00343e; }
.secondary { width: 100%; margin-top: 6px; padding: 7px; border: 1px solid #d1d5db; border-radius: 8px;
  background: #fff; color: #374151; font-size: 13px; cursor: pointer; }
```

Update `src/popup/popup.html` head to link nothing extra (CSS is imported by the tsx; Vite handles it).

- [ ] **Step 4: Verify** — `npx vitest run && npm run build` → tests PASS, build clean.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: popup verdict UI with score badge and language toggle

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 15: Report page UI

**Files:**
- Modify: `src/report/report.tsx`, `src/report/report.html`
- Create: `src/report/report.css`

**Interfaces:**
- Consumes: `chrome.storage.session` key `result:<tabId>` (tab id from `?tab=` query param), `ScoreBadge`, i18n.
- Produces: the full report page — profile card, 4 group sections with check tables, export buttons.

- [ ] **Step 1: Implement `src/report/report.tsx`** (UI composition — logic is already tested; this page is verified by build + manual smoke):

```tsx
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { t, initLang, persistLang, getLang, checkTitle } from '../i18n';
import { ScoreBadge, gradeColor } from '../ui/Score';
import type { AnalysisResult, Check, CheckGroup } from '../types';
import './report.css';

const GROUPS: CheckGroup[] = ['onpage', 'technical', 'structured', 'geo'];
const STATUS_ICON: Record<Check['status'], string> = { pass: '✓', warn: '!', fail: '✕', na: '—' };

function CheckRow({ c }: { c: Check }) {
  const [open, setOpen] = useState(false);
  const lang = getLang();
  return (
    <>
      <tr class={`row ${c.status}`} onClick={() => setOpen(o => !o)}>
        <td class={`st ${c.status}`}>{STATUS_ICON[c.status]}</td>
        <td>{checkTitle(c.id)}</td>
        <td class="ev">{c.evidence ?? ''}</td>
        <td>{t(`status_${c.status}` as any)}</td>
      </tr>
      {open && c.fix && (
        <tr class="fix"><td colSpan={4}><strong>{t('howToFix')}:</strong> {c.fix[lang]}</td></tr>
      )}
    </>
  );
}

function App() {
  const [result, setResult] = useState<AnalysisResult | null | 'missing'>(null);
  const [, bump] = useState(0);

  useEffect(() => {
    initLang().then(() => {
      document.documentElement.dir = getLang() === 'ar' ? 'rtl' : 'ltr';
      bump(x => x + 1);
    });
    const tabId = new URLSearchParams(location.search).get('tab');
    chrome.storage.session.get(`result:${tabId}`).then(st => {
      setResult((st[`result:${tabId}`] as AnalysisResult) ?? 'missing');
    });
  }, []);

  async function toggleLang() {
    await persistLang(getLang() === 'ar' ? 'en' : 'ar');
    document.documentElement.dir = getLang() === 'ar' ? 'rtl' : 'ltr';
    bump(x => x + 1);
  }

  if (result === null) return <p class="msg">{t('analyzing')}</p>;
  if (result === 'missing') return <p class="msg">{t('noResult')}</p>;

  const { profile: p, scores } = result;
  return (
    <div class="report">
      <header>
        <h1>{t('appName')} — {p.store.name ?? p.store.url}</h1>
        <div class="actions">
          <button onClick={toggleLang}>{getLang() === 'ar' ? 'EN' : 'ع'}</button>
          <button onClick={() => window.print()}>{t('exportPdf')}</button>
          <button onClick={() => navigator.clipboard.writeText(JSON.stringify(result, null, 2))}>{t('copyJson')}</button>
        </div>
      </header>

      <section class="card profile">
        <h2>{t('storeProfile')}</h2>
        <dl>
          <dt>{t('platform')}</dt>
          <dd>{p.detection.platform} <small>({Math.round(p.detection.confidence * 100)}%)</small></dd>
          {p.theme?.name && <><dt>{t('theme')}</dt><dd>{p.theme.name} {p.theme.version ?? ''} <small>{p.theme.source ?? ''}</small></dd></>}
          <dt>{t('languages')}</dt>
          <dd>{p.languages.map(l => l.name ?? l.code).join('، ') || '—'}</dd>
          <dt>{t('currencies')}</dt>
          <dd>{p.currencies.map(c => c.code + (c.isDefault ? ' ★' : '')).join('، ') || '—'}</dd>
          <dt>{t('colors')}</dt>
          <dd class="swatches">{p.colors.palette.map(c => <span class="swatch" style={{ background: c }} title={c} />)}</dd>
          {p.tech.length > 0 && <><dt>{t('techStack')}</dt><dd>{p.tech.map(x => x.name).join('، ')}</dd></>}
        </dl>
        <details>
          <summary>{t('evidence')}</summary>
          <ul>{p.detection.evidence.map(e => <li><strong>{e.label}:</strong> {e.value}</li>)}</ul>
        </details>
      </section>

      <section class="card dashboard">
        <div class="overall"><ScoreBadge score={scores.overall} size={120} /><span>{t('overallScore')}</span></div>
        <div class="groups">
          {GROUPS.map(g => (
            <div class="group-badge" style={{ borderColor: gradeColor(scores.groups[g].score) }}>
              <span class="num" style={{ color: gradeColor(scores.groups[g].score) }}>
                {scores.groups[g].applicable ? scores.groups[g].score : '—'}
              </span>
              <span>{t(`group_${g}` as any)}</span>
            </div>
          ))}
        </div>
      </section>

      {GROUPS.map(g => (
        <section class="card">
          <h2>{t(`group_${g}` as any)}</h2>
          <table>
            <tbody>{scores.groups[g].checks.map(c => <CheckRow c={c} />)}</tbody>
          </table>
        </section>
      ))}
    </div>
  );
}

render(<App />, document.getElementById('app')!);
```

- [ ] **Step 2: Write `src/report/report.css`** (complete):

```css
* { box-sizing: border-box; margin: 0; }
body { font-family: system-ui, 'Segoe UI', Tahoma, sans-serif; background: #f3f4f6; color: #111827; }
.report { max-width: 860px; margin: 0 auto; padding: 24px 16px; }
.msg { padding: 48px; text-align: center; color: #6b7280; }
header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 8px; }
h1 { font-size: 20px; }
h2 { font-size: 15px; margin-bottom: 10px; color: #004956; }
.actions button { margin-inline-start: 6px; border: 1px solid #d1d5db; background: #fff; border-radius: 6px; padding: 6px 12px; cursor: pointer; }
.card { background: #fff; border-radius: 12px; padding: 16px; margin-bottom: 16px; box-shadow: 0 1px 2px rgb(0 0 0 / 0.06); }
dl { display: grid; grid-template-columns: 140px 1fr; gap: 6px 12px; }
dt { color: #6b7280; font-size: 13px; }
dd { font-size: 14px; }
.swatches { display: flex; gap: 4px; }
.swatch { width: 20px; height: 20px; border-radius: 4px; border: 1px solid #e5e7eb; display: inline-block; }
details { margin-top: 10px; font-size: 13px; color: #374151; }
.dashboard { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }
.overall { display: flex; flex-direction: column; align-items: center; gap: 4px; font-weight: 600; }
.groups { display: flex; gap: 12px; flex-wrap: wrap; }
.group-badge { border: 2px solid; border-radius: 10px; padding: 10px 14px; display: flex; flex-direction: column; align-items: center; min-width: 110px; }
.group-badge .num { font-size: 22px; font-weight: 700; }
.group-badge span:last-child { font-size: 12px; color: #6b7280; text-align: center; }
table { width: 100%; border-collapse: collapse; }
.row { cursor: pointer; border-top: 1px solid #f3f4f6; }
.row td { padding: 8px 6px; font-size: 13px; }
.row .ev { color: #6b7280; font-size: 12px; }
.st { width: 26px; text-align: center; font-weight: 700; border-radius: 4px; }
.st.pass { color: #10b981; } .st.warn { color: #f59e0b; } .st.fail { color: #ef4444; } .st.na { color: #9ca3af; }
.fix td { background: #f0fdfa; font-size: 13px; padding: 8px 10px; border-radius: 6px; }
@media print {
  .actions, .lang { display: none; }
  body { background: #fff; }
  .card { box-shadow: none; border: 1px solid #e5e7eb; }
}
```

- [ ] **Step 3: Verify** — `npm run build && npx vitest run && npx tsc --noEmit` → all clean.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: full report page with score dashboard and check tables

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 16: Design-capture signals

**Files:**
- Modify: `src/types.ts` (add `designRaw` to `PageSignals`), `src/collect.ts`, `tests/helpers/signals.ts`
- Test: `tests/design/collect-design.test.ts`

**Interfaces:**
- Produces: `PageSignals.designRaw: DesignRaw` populated by `collectSignals`. Type:

```ts
export interface DomSectionRaw {
  tag: string; cls: string; imgs: number; headings: number;
  hasPrice: boolean; hasVideo: boolean; nearTop: boolean;
  textSample: string; // <=60 chars, classification only — never exported
}
export interface DesignRaw {
  bodyFont?: string; baseSize?: string; bodyColor?: string; bodyBg?: string;
  headingFont?: string; headingWeight?: string;
  buttonBg?: string; buttonColor?: string; buttonRadius?: string;
  rootVars: Record<string, string>;   // the fixed Salla var list
  shopifySections: string[];
  domSections: DomSectionRaw[];
}
```

- [ ] **Step 1: Add types.** In `src/types.ts` add the two interfaces above and the field `designRaw: DesignRaw;` to `PageSignals`. In `tests/helpers/signals.ts` add to the default object:

```ts
    designRaw: { rootVars: {}, shopifySections: [], domSections: [] },
```

- [ ] **Step 2: Write failing tests** — `tests/design/collect-design.test.ts`:

```ts
// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { collectSignals } from '../../src/collect';

function docFrom(html: string): Document {
  const d = document.implementation.createHTMLDocument('');
  d.documentElement.innerHTML = html;
  return d;
}

describe('designRaw collection', () => {
  it('collects shopify section types', () => {
    const d = docFrom(`<body>
      <div id="shopify-section-slideshow" data-section-type="slideshow"></div>
      <div id="shopify-section-featured-collection"></div></body>`);
    const s = collectSignals(d, 'https://x.example/');
    expect(s.designRaw.shopifySections).toEqual(['slideshow', 'featured-collection']);
  });

  it('scans top-level sections with image/heading/price/video signals', () => {
    const d = docFrom(`<body><main>
      <section class="hero-swiper"><img><img><img></section>
      <section class="products"><h3>عطر</h3><span>120 ر.س</span></section>
      <section><iframe src="https://www.youtube.com/embed/x"></iframe></section>
    </main></body>`);
    const s = collectSignals(d, 'https://x.example/');
    expect(s.designRaw.domSections.length).toBe(3);
    expect(s.designRaw.domSections[0]).toMatchObject({ imgs: 3, nearTop: true });
    expect(s.designRaw.domSections[0].cls).toContain('hero-swiper');
    expect(s.designRaw.domSections[1].hasPrice).toBe(true);
    expect(s.designRaw.domSections[2].hasVideo).toBe(true);
  });

  it('caps domSections at 30 and textSample at 60 chars', () => {
    const many = Array.from({ length: 40 }, () => `<section>${'نص '.repeat(50)}</section>`).join('');
    const d = docFrom(`<body><main>${many}</main></body>`);
    const s = collectSignals(d, 'https://x.example/');
    expect(s.designRaw.domSections.length).toBe(30);
    expect(s.designRaw.domSections[0].textSample.length).toBeLessThanOrEqual(60);
  });
});
```

- [ ] **Step 3: Run to verify failure** — `npx vitest run tests/design/` → FAIL.

- [ ] **Step 4: Implement.** In `src/collect.ts` add and call from `collectSignals` (set `designRaw: collectDesignRaw(doc)` in the returned object):

```ts
import type { DesignRaw, DomSectionRaw } from './types';

const SALLA_VARS = ['--color-primary', '--color-primary-dark', '--color-primary-light',
  '--color-primary-reverse', '--font-main'];
const PRICE_RE = /\d+[.,]?\d*\s*(ر\.س|ريال|SAR|AED|KWD|USD|\$|€)/;

export function collectDesignRaw(doc: Document): DesignRaw {
  const win = doc.defaultView;
  const g = (el: Element | null, prop: string): string | undefined => {
    if (!el || !win?.getComputedStyle) return undefined;
    try { const v = win.getComputedStyle(el).getPropertyValue(prop).trim(); return v || undefined; }
    catch { return undefined; }
  };
  const root = doc.documentElement;
  const body = doc.body;
  const btn = doc.querySelector('[name="add"],button[type="submit"],[class*="add-to-cart"],[class*="btn-primary"],.btn,button');
  const h = doc.querySelector('h1,h2');

  const rootVars: Record<string, string> = {};
  for (const k of SALLA_VARS) { const v = g(root, k); if (v) rootVars[k] = v; }

  const shopifySections = Array.from(doc.querySelectorAll('[id^="shopify-section"]'))
    .map(e => (e as HTMLElement).dataset.sectionType || e.id.replace('shopify-section-', ''))
    .filter(Boolean);

  const nodes = Array.from(doc.querySelectorAll('main > *, main section, body > section'));
  const seen = new Set<Element>();
  const domSections: DomSectionRaw[] = [];
  for (const e of nodes) {
    if (seen.has(e) || domSections.length >= 30) continue;
    seen.add(e);
    domSections.push({
      tag: e.tagName.toLowerCase(),
      cls: (e.className || '').toString().slice(0, 80),
      imgs: e.querySelectorAll('img').length,
      headings: e.querySelectorAll('h1,h2,h3').length,
      hasPrice: PRICE_RE.test((e.textContent || '').slice(0, 2000)),
      hasVideo: !!e.querySelector('video,iframe[src*="youtube"],iframe[src*="vimeo"]'),
      nearTop: domSections.length < 3,
      textSample: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
    });
  }

  return {
    bodyFont: g(body, 'font-family'), baseSize: g(body, 'font-size'),
    bodyColor: g(body, 'color'), bodyBg: g(body, 'background-color'),
    headingFont: g(h, 'font-family'), headingWeight: g(h, 'font-weight'),
    buttonBg: g(btn, 'background-color'), buttonColor: g(btn, 'color'),
    buttonRadius: g(btn, 'border-radius'),
    rootVars, shopifySections, domSections,
  };
}
```

- [ ] **Step 5: Run all tests** — `npx vitest run && npx tsc --noEmit` → all PASS (existing suites unaffected: `makeSignals` now supplies `designRaw`).

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: design-capture signal collection

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 17: Design profile builder (tokens, font map, section classifier)

**Files:**
- Create: `src/design/profile.ts`
- Test: `tests/design/profile.test.ts`

**Interfaces:**
- Produces:

```ts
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
  unread: string[]; // token names whose source is inferred/default
}
```

`buildDesignProfile(s: PageSignals, p: StoreProfile): DesignProfile`, plus exported helpers `toHex(color: string): string | null`, `mapSallaFont(family?: string): TokenValue`, `classifySections(raw: DesignRaw): {type: string; confidence: number}[]`. Fixed font set: `DINNextLTArabic`, `Amazon-Ember`, `Apple`, `Dubai`, `Estedad`.

- [ ] **Step 1: Write failing tests** — `tests/design/profile.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { toHex, mapSallaFont, classifySections, buildDesignProfile } from '../../src/design/profile';
import { makeSignals } from '../helpers/signals';
import { buildProfile } from '../../src/analyze/profile';
import { sallaConfig } from '../fixtures/salla-config';

describe('toHex', () => {
  it('converts rgb and passes hex through', () => {
    expect(toHex('rgb(0, 73, 86)')).toBe('#004956');
    expect(toHex('rgba(255, 0, 0, 0.5)')).toBe('#ff0000');
    expect(toHex('#AbC')).toBe('#aabbcc');
    expect(toHex('#004956')).toBe('#004956');
    expect(toHex('transparent')).toBeNull();
  });
});

describe('mapSallaFont', () => {
  it('maps known families and records the source string', () => {
    expect(mapSallaFont('"DIN Next LT Arabic", sans-serif'))
      .toEqual({ value: 'DINNextLTArabic', source: 'mapped', from: '"DIN Next LT Arabic", sans-serif' });
    expect(mapSallaFont('Dubai, sans-serif').value).toBe('Dubai');
    expect(mapSallaFont('-apple-system, BlinkMacSystemFont').value).toBe('Apple');
    expect(mapSallaFont('Amazon Ember Arabic').value).toBe('Amazon-Ember');
    expect(mapSallaFont('Estedad-VF').value).toBe('Estedad');
  });
  it('defaults to DINNextLTArabic when unknown/missing', () => {
    expect(mapSallaFont('Papyrus')).toEqual({ value: 'DINNextLTArabic', source: 'default', from: 'Papyrus' });
    expect(mapSallaFont(undefined).source).toBe('default');
  });
});

describe('classifySections', () => {
  it('maps shopify section types directly with high confidence', () => {
    const out = classifySections({
      rootVars: {}, domSections: [],
      shopifySections: ['slideshow', 'featured-collection', 'video', 'testimonials'],
    });
    expect(out).toEqual([
      { type: 'hero-slider', confidence: 0.9 },
      { type: 'featured-products', confidence: 0.9 },
      { type: 'video', confidence: 0.9 },
      { type: 'testimonials', confidence: 0.9 },
    ]);
  });
  it('classifies dom sections heuristically', () => {
    const base = { hasPrice: false, hasVideo: false, headings: 0, imgs: 0, tag: 'section', textSample: '' };
    const out = classifySections({
      rootVars: {}, shopifySections: [],
      domSections: [
        { ...base, cls: 'hero swiper-container', imgs: 4, nearTop: true },
        { ...base, cls: 'product-grid', hasPrice: true, imgs: 8, headings: 4, nearTop: false },
        { ...base, cls: 'reviews-testimonials', nearTop: false },
        { ...base, cls: '', hasVideo: true, nearTop: false },
      ],
    });
    expect(out.map(x => x.type)).toEqual(['hero-slider', 'featured-products', 'testimonials', 'video']);
    out.forEach(x => expect(x.confidence).toBeLessThan(0.9));
  });
});

describe('buildDesignProfile', () => {
  it('salla source: extracted tokens + theme id/version from assets url', () => {
    const cfg = {
      ...sallaConfig,
      theme: { ...sallaConfig.theme, assets: 'https://cdn.assets.salla.network/themes/581928698/1.197.0/:path' },
    };
    const s = makeSignals({ url: 'https://laverne.com/ar/', probe: { salla: cfg } });
    const d = buildDesignProfile(s, buildProfile(s));
    expect(d.source.platform).toBe('salla');
    expect(d.salla).toEqual({ themeId: '581928698', themeVersion: '1.197.0', instanceId: '632105401' });
    expect(d.tokens.primary).toMatchObject({ value: '#000000', source: 'extracted' });
    expect(d.tokens.isDark).toMatchObject({ value: true, source: 'extracted' });
    expect(d.tokens.isRtl).toMatchObject({ value: true, source: 'extracted' });
  });
  it('generic source: computed styles marked extracted, gaps marked default and listed in unread', () => {
    const s = makeSignals({
      url: 'https://x.example/',
      designRaw: {
        rootVars: {}, shopifySections: [], domSections: [],
        buttonBg: 'rgb(255, 102, 0)', bodyColor: 'rgb(17, 24, 39)',
        bodyBg: 'rgb(255, 255, 255)', buttonRadius: '8px', bodyFont: 'Papyrus',
      },
    });
    const d = buildDesignProfile(s, buildProfile(s));
    expect(d.tokens.primary).toMatchObject({ value: '#ff6600', source: 'extracted' });
    expect(d.tokens.radius).toMatchObject({ value: '8px', source: 'extracted' });
    expect(d.tokens.isDark).toMatchObject({ value: false, source: 'inferred' });
    expect(d.tokens.font.source).toBe('default');
    expect(d.unread).toContain('font');
    expect(d.unread).toContain('isDark');
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/design/profile.test.ts` → FAIL.

- [ ] **Step 3: Implement `src/design/profile.ts`**

```ts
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
```

- [ ] **Step 4: Run all tests** — `npx vitest run && npx tsc --noEmit` → all PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: design profile builder with font mapping and section classifier

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 18: Design-capture exports + report UI section

**Files:**
- Create: `src/design/export.ts`
- Modify: `src/report/report.tsx`, `src/report/report.css`, `src/background.ts` (include `designProfile` in `AnalysisResult`), `src/types.ts` (add `designProfile` field), `src/i18n/ar.ts`, `src/i18n/en.ts`
- Test: `tests/design/export.test.ts`

**Interfaces:**
- `AnalysisResult` gains `designProfile: DesignProfile` (background computes it via `buildDesignProfile` next to `runChecks`).
- Produces: `designProfileJson(d: DesignProfile): string` (pretty JSON), `claudeCodePrompt(d: DesignProfile): string`, `SECTION_TARGETS` mapping table.

- [ ] **Step 1: Write failing tests** — `tests/design/export.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { claudeCodePrompt, designProfileJson, SECTION_TARGETS } from '../../src/design/export';
import type { DesignProfile } from '../../src/design/profile';

const base: DesignProfile = {
  source: { url: 'https://x.example/', platform: 'shopify', confidence: 1 },
  tokens: {
    primary: { value: '#ff6600', source: 'extracted' },
    text: { value: '#111111', source: 'extracted' },
    background: { value: '#ffffff', source: 'extracted' },
    isDark: { value: false, source: 'inferred', from: 'background #ffffff' },
    font: { value: 'DINNextLTArabic', source: 'default', from: 'Papyrus' },
    radius: { value: '8px', source: 'extracted' },
    isRtl: { value: true, source: 'extracted' },
  },
  layout: { sections: [{ type: 'hero-slider', confidence: 0.7 }, { type: 'featured-products', confidence: 0.9 }] },
  unread: ['isDark', 'font'],
};

describe('designProfileJson', () => {
  it('is valid pretty JSON of the profile', () => {
    expect(JSON.parse(designProfileJson(base))).toEqual(base);
  });
});

describe('claudeCodePrompt — non-salla source', () => {
  const out = claudeCodePrompt(base);
  it('contains the :root block with twig vars and captured radius', () => {
    expect(out).toContain("--font-main: '{{theme.font.name}}'");
    expect(out).toContain('--color-primary: {{ theme.color.primary }}');
    expect(out).toContain('--radius-base: 8px');
  });
  it('lists literal values separately and maps sections to salla targets', () => {
    expect(out).toContain('#ff6600');
    expect(out).toContain('component-photos-slider');
    expect(out).toContain('component-featured-products');
    expect(out).toContain('twilight.json');
  });
  it('carries the non-negotiable rules and the unread list', () => {
    expect(out).toMatch(/Nothing from the source store/i);
    expect(out).toContain('isDark');
    expect(out).toContain('font');
  });
});

describe('claudeCodePrompt — salla source', () => {
  it('outputs an install plan, no code', () => {
    const salla: DesignProfile = {
      ...base,
      source: { ...base.source, platform: 'salla' },
      salla: { themeId: '581928698', themeVersion: '1.197.0', instanceId: '632105401' },
    };
    const out = claudeCodePrompt(salla);
    expect(out).toContain('581928698');
    expect(out).toContain('1.197.0');
    expect(out).toMatch(/instance id/i);
    expect(out).not.toContain(':root');
  });
});

describe('SECTION_TARGETS', () => {
  it('covers every classifier type', () => {
    for (const t of ['hero-slider', 'quick-links', 'featured-products', 'testimonials', 'square-photos', 'store-features', 'video'])
      expect(SECTION_TARGETS[t], t).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/design/export.test.ts` → FAIL.

- [ ] **Step 3: Implement `src/design/export.ts`**

```ts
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
```

- [ ] **Step 4: Wire into the pipeline and UI**

`src/types.ts`: add to `AnalysisResult`:

```ts
  designProfile: import('./design/profile').DesignProfile;
```

(Plain import at top of file is fine too: `import type { DesignProfile } from './design/profile';` then `designProfile: DesignProfile;` — use the plain import.)

`src/background.ts` — in `analyzeTab`, after `runChecks`:

```ts
import { buildDesignProfile } from './design/profile';
// ...
const result: AnalysisResult = {
  profile, scores,
  designProfile: buildDesignProfile(signals, profile),
  analyzedAt: new Date().toISOString(),
  pageUrl: signals.url,
};
```

`src/i18n/ar.ts` — add keys:

```ts
  designCapture: 'نسخ هوية التصميم',
  designCaptureHint: 'ألوان وخطوط وبنية الأقسام فقط — بدون شعارات أو صور أو نصوص من المتجر الأصلي.',
  copyBuildPrompt: 'نسخ برومبت Claude Code',
  copyStyleJson: 'نسخ الهوية كنص',
  downloadProfile: 'تحميل JSON',
  unreadFields: 'حقول لم تُقرأ مباشرة',
```

`src/i18n/en.ts` — same keys:

```ts
  designCapture: 'Design capture',
  designCaptureHint: 'Colors, fonts and section structure only — no logos, images or copy from the source store.',
  copyBuildPrompt: 'Copy Claude Code prompt',
  copyStyleJson: 'Copy style as text',
  downloadProfile: 'Download JSON',
  unreadFields: 'Fields not read directly',
```

`src/report/report.tsx` — add after the score dashboard section (before the per-group check sections):

```tsx
import { claudeCodePrompt, designProfileJson } from '../design/export';
// inside App(), result available as `result`:
const dp = result.designProfile;

function download() {
  const blob = new Blob([designProfileJson(dp)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'design-profile.json';
  a.click();
  URL.revokeObjectURL(a.href);
}

// JSX section:
<section class="card design">
  <h2>{t('designCapture')}</h2>
  <p class="hint">{t('designCaptureHint')}</p>
  <div class="design-actions">
    <button onClick={() => navigator.clipboard.writeText(claudeCodePrompt(dp))}>{t('copyBuildPrompt')}</button>
    <button onClick={() => navigator.clipboard.writeText(designProfileJson(dp))}>{t('copyStyleJson')}</button>
    <button onClick={download}>{t('downloadProfile')}</button>
  </div>
  {dp.unread.length > 0 && (
    <p class="hint">{t('unreadFields')}: {dp.unread.join('، ')}</p>
  )}
</section>
```

`src/report/report.css` — add:

```css
.design-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.design-actions button { border: 1px solid #d1d5db; background: #fff; border-radius: 6px; padding: 8px 12px; cursor: pointer; }
.design-actions button:hover { background: #f0fdfa; }
.hint { font-size: 12px; color: #6b7280; margin-bottom: 8px; }
```

Guard for old stored results: if `result.designProfile` is missing (stale session storage), hide the section (`{result.designProfile && (...)}`).

- [ ] **Step 5: Run everything** — `npx vitest run && npx tsc --noEmit && npm run build` → all PASS/clean (i18n parity test forces both dictionaries updated).

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: design capture exports and report section

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 20: Salla design tokens + fonts foundation

**Files:**
- Create: `src/ui/tokens.css`, `src/ui/fonts.css`, `src/assets/fonts/` (IBM Plex Sans Arabic 400/500/700 TTF)
- Modify: `src/popup/popup.tsx`, `src/report/report.tsx` (import the two new css files before their own css)

**Interfaces:**
- Produces: CSS custom properties every later UI task uses. Nothing else changes visually yet.

- [ ] **Step 1: Download the open-licensed fonts** (OFL — bundling permitted):

```bash
mkdir -p src/assets/fonts
for w in Regular Medium Bold; do
  curl -fsSL -o "src/assets/fonts/IBMPlexSansArabic-$w.ttf" \
    "https://github.com/google/fonts/raw/main/ofl/ibmplexsansarabic/IBMPlexSansArabic-$w.ttf"
done
ls -la src/assets/fonts   # three .ttf files, each > 100KB
```

- [ ] **Step 2: Write `src/ui/tokens.css`** (exact values from the Salla design system — do not approximate):

```css
:root {
  /* color */
  --c-primary: #004956;
  --c-primary-dark: #003a44;
  --c-primary-lightest: #F1F8F9;
  --c-secondary: #A4FFE5;
  --c-secondary-bright: #2CF2C7;
  --c-secondary-lightest: #F1FFFB;
  --c-success: #2BBF86;
  --c-info: #74ABF5;
  --c-warning: #FFBF69;
  --c-danger: #F77479;
  --c-surface: #FFFFFF;
  --c-surface-alt: #F7F7F7;
  --c-fg: #1A1A1A;
  --c-fg-muted: #555555;
  --c-fg-soft: #888888;
  --c-line: #ECECEC;
  /* type */
  --font-sans: "PingAR LT", "PingARLT", "Ping AR + LT", "IBM Plex Sans Arabic",
    "Tajawal", system-ui, sans-serif;
  /* radius */
  --r-input: 8px; --r-btn: 12px; --r-card: 20px; --r-pill: 999px;
  /* shadow */
  --shadow-sm: 0 1px 2px rgba(0,73,86,.06);
  --shadow-md: 0 8px 24px rgba(0,73,86,.08);
  --shadow-lg: 0 24px 48px rgba(0,73,86,.10);
  /* space (4px base) */
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px;
  --space-5: 20px; --space-6: 24px; --space-8: 32px; --space-10: 40px;
  /* motion */
  --duration-fast: 150ms; --duration-base: 250ms;
  --ease-out: cubic-bezier(.16,1,.3,1);
}
```

- [ ] **Step 3: Write `src/ui/fonts.css`**:

```css
@font-face { font-family: "IBM Plex Sans Arabic"; font-weight: 400; font-display: swap;
  src: url("../assets/fonts/IBMPlexSansArabic-Regular.ttf") format("truetype"); }
@font-face { font-family: "IBM Plex Sans Arabic"; font-weight: 500; font-display: swap;
  src: url("../assets/fonts/IBMPlexSansArabic-Medium.ttf") format("truetype"); }
@font-face { font-family: "IBM Plex Sans Arabic"; font-weight: 700; font-display: swap;
  src: url("../assets/fonts/IBMPlexSansArabic-Bold.ttf") format("truetype"); }
```

- [ ] **Step 4: Import in both UIs** — in `popup.tsx` and `report.tsx`, before the existing css import:

```ts
import '../ui/tokens.css';
import '../ui/fonts.css';
```

- [ ] **Step 5: Verify + commit** — `npx vitest run && npx tsc --noEmit && npm run build` (fonts appear under `dist/assets/`).

```bash
git add -A && git commit -m "feat: Salla design tokens and bundled Arabic font

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 21: Platform icons + toolbar icons

**Files:**
- Create: `src/assets/platforms/*.svg` (11 files), `src/ui/PlatformIcon.tsx`, `scripts/make-icons.mjs`, `icons/icon{16,32,48,128}.png`
- Modify: `manifest.json` (icons + action.default_icon), `build.mjs` (copy `icons/` into dist)

**Interfaces:**
- Produces: `<PlatformIcon platform={Platform} size={number} />` — renders the platform logo (official Simple Icons SVG in brand color where available, drawn badge for salla/zid, generic for custom/unknown).

- [ ] **Step 1: Fetch official logo SVGs** (Simple Icons CDN serves the official logo path in a chosen brand color — MIT-licensed set):

```bash
mkdir -p src/assets/platforms icons scripts
curl -fsSL -o src/assets/platforms/shopify.svg     "https://cdn.simpleicons.org/shopify/95BF47"
curl -fsSL -o src/assets/platforms/wordpress.svg   "https://cdn.simpleicons.org/wordpress/21759B"
curl -fsSL -o src/assets/platforms/woocommerce.svg "https://cdn.simpleicons.org/woocommerce/96588A"
curl -fsSL -o src/assets/platforms/wix.svg         "https://cdn.simpleicons.org/wix/0C6EFC"
curl -fsSL -o src/assets/platforms/squarespace.svg "https://cdn.simpleicons.org/squarespace/000000"
curl -fsSL -o src/assets/platforms/webflow.svg     "https://cdn.simpleicons.org/webflow/146EF5"
curl -fsSL -o src/assets/platforms/magento.svg     "https://cdn.simpleicons.org/magento/EC6737"
curl -fsSL -o src/assets/platforms/bigcommerce.svg "https://cdn.simpleicons.org/bigcommerce/121118"
curl -fsSL -o src/assets/platforms/opencart.svg    "https://cdn.simpleicons.org/opencart/2AC2EF"
grep -L "<svg" src/assets/platforms/*.svg   # must print nothing (all are real SVGs)
```

- [ ] **Step 2: Draw salla/zid/custom/unknown badges** (brand-colored, replaceable later with official files):

`src/assets/platforms/salla.svg` — Salla teal rounded square + white basket mark:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <rect width="24" height="24" rx="6" fill="#004956"/>
  <path d="M8 10h8l-.9 7.2a1.5 1.5 0 0 1-1.49 1.3h-3.22a1.5 1.5 0 0 1-1.49-1.3L8 10z" fill="#A4FFE5"/>
  <path d="M9.5 10V8.6a2.5 2.5 0 0 1 5 0V10" fill="none" stroke="#A4FFE5" stroke-width="1.4" stroke-linecap="round"/>
</svg>
```

`src/assets/platforms/zid.svg` — Zid purple rounded square + white wordmark:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <rect width="24" height="24" rx="6" fill="#5B2E90"/>
  <text x="12" y="16.2" text-anchor="middle" font-family="Arial, sans-serif" font-size="9.5" font-weight="700" fill="#FFFFFF">zid</text>
</svg>
```

`custom.svg` / `unknown.svg` — neutral gray rounded square with a storefront / question glyph respectively (same 24×24 rect pattern, fill `#737373`, glyph `#FFFFFF` — storefront: simple awning path `M6 10h12v8H6z` + `M5 7h14l1 3H4l1-3z`; unknown: centered `?` text glyph).

- [ ] **Step 3: `src/ui/PlatformIcon.tsx`**:

```tsx
import type { Platform } from '../types';
import salla from '../assets/platforms/salla.svg';
import shopify from '../assets/platforms/shopify.svg';
import zid from '../assets/platforms/zid.svg';
import woocommerce from '../assets/platforms/woocommerce.svg';
import wordpress from '../assets/platforms/wordpress.svg';
import webflow from '../assets/platforms/webflow.svg';
import wix from '../assets/platforms/wix.svg';
import squarespace from '../assets/platforms/squarespace.svg';
import magento from '../assets/platforms/magento.svg';
import opencart from '../assets/platforms/opencart.svg';
import bigcommerce from '../assets/platforms/bigcommerce.svg';
import custom from '../assets/platforms/custom.svg';
import unknown from '../assets/platforms/unknown.svg';

const ICONS: Record<Platform, string> = {
  salla, shopify, zid, woocommerce, wordpress, webflow, wix,
  squarespace, magento, opencart, bigcommerce, custom, unknown,
};

export function PlatformIcon({ platform, size }: { platform: Platform; size: number }) {
  return <img src={ICONS[platform]} width={size} height={size} alt={platform} style={{ borderRadius: 6 }} />;
}
```

Add `declare module '*.svg' { const url: string; export default url; }` in a new `src/vite-env.d.ts` if tsc complains.

- [ ] **Step 4: Toolbar PNGs** — `scripts/make-icons.mjs`, a dependency-free PNG writer (solid Salla-teal rounded square with a mint dot — simple but on-brand):

```js
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = buf => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
function png(size, pixelFn) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixelFn(x, y, size);
      raw.set([r, g, b, a], row + 1 + x * 4);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}
// Salla-teal rounded square, mint "scan dot" at upper-right third
const TEAL = [0x00, 0x49, 0x56, 255], MINT = [0xa4, 0xff, 0xe5, 255], NONE = [0, 0, 0, 0];
const pixel = (x, y, s) => {
  const r = s * 0.22, cx = Math.min(Math.max(x, r), s - r), cy = Math.min(Math.max(y, r), s - r);
  if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) return NONE;           // outside rounded corners
  const dx = x - s * 0.68, dy = y - s * 0.34, dot = s * 0.16;
  if (dx * dx + dy * dy <= dot * dot) return MINT;
  return TEAL;
};
mkdirSync('icons', { recursive: true });
for (const s of [16, 32, 48, 128]) writeFileSync(`icons/icon${s}.png`, png(s, pixel));
console.log('icons written');
```

Run: `node scripts/make-icons.mjs` → 4 PNGs. Add to `manifest.json`:

```json
  "icons": { "16": "icons/icon16.png", "32": "icons/icon32.png", "48": "icons/icon48.png", "128": "icons/icon128.png" },
```

and inside `action`: `"default_icon": { "16": "icons/icon16.png", "32": "icons/icon32.png" }`. In `build.mjs` after the manifest copy: `cpSync('icons', 'dist/icons', { recursive: true });`.

- [ ] **Step 5: Wire into UIs** — popup platform banner and report profile card render `<PlatformIcon platform={p.detection.platform} size={28} />` beside the platform name (full restyle comes in Task 22).

- [ ] **Step 6: Verify + commit** — `npx vitest run && npx tsc --noEmit && npm run build`; confirm `dist/icons/` and platform SVGs in `dist/assets/`.

```bash
git add -A && git commit -m "feat: platform logos and toolbar icons

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 22: Popup re-skin — Salla style with tabs

**Files:**
- Modify: `src/popup/popup.tsx`, `src/popup/popup.css`, `src/i18n/ar.ts`, `src/i18n/en.ts`

**Interfaces:**
- Consumes: tokens.css vars, PlatformIcon, existing AnalysisResult (incl. `site` after Task 24 — the popup must render fine when `result.site` is undefined).
- Produces: tabbed popup. Tab state is local (default first tab). New i18n keys (both dictionaries): `tab_overview` (نظرة عامة/Overview), `tab_scores` (التقييم/Scores), `tab_store` (المتجر/Store), `tab_tech` (التقنيات/Tech), `contacts` (التواصل/Contacts), `social` (الحسابات/Social), `mobileApps` (تطبيقات الجوال/Mobile apps), `noTech` (لا توجد أدوات مكتشفة/No tools detected), `pagesScanned` (صفحات مفحوصة/pages scanned), `checksPassed` (ناجح/passed), `checksWarn` (تحذير/warnings), `checksFailed` (فاشل/failed).

**Layout contract (exact tokens, width 400px, RTL logical properties throughout):**
1. **Header**: white, border-bottom 1px `--c-line`; app name Body-M 700 `--c-primary`; lang toggle = ghost pill (border 1px `--c-line`, radius `--r-pill`).
2. **Platform banner**: background `--c-primary`, color white, padding `--space-4` `--space-5`; PlatformIcon 32 on a white radius-8 chip; platform name 16/700; store name 13/400 mint (`--c-secondary`); confidence as a mint-bright dot + percent 12px.
3. **Tab bar**: 4 equal buttons, 13px/500, `--c-fg-muted`; active = `--c-primary` text + 2px bottom border `--c-primary`; background `--c-surface-alt`.
4. **Overview tab**: ScoreBadge 96 centered in a card (radius `--r-card`, shadow `--shadow-sm`, padding `--space-5`); top-gaps list — each gap a row with a status dot (`--c-danger` fail / `--c-warning` warn) and 13px text; primary CTA «التقرير الكامل» = teal pill (`--c-primary`, radius `--r-pill`, 14px/600, full-width, hover `--c-primary-dark`); secondary «إعادة الفحص» ghost pill; pages-scanned chip (mint-lightest bg `--c-secondary-lightest`, teal text, radius `--r-pill`) shown only when `result.site` exists.
5. **Scores tab**: one row per group — group name 13px, horizontal bar (height 8, radius 999, track `--c-surface-alt`, fill = gradeColor(score) — KEEP the existing gradeColor mapping but swap band colors to the Salla status set: ≥90 `#2BBF86`, 70–89 `#2CF2C7`, 50–69 `#FFBF69`, <50 `#F77479` — update `src/ui/Score.tsx` and its test), score number 14/700, and beneath: pass/warn/fail counts as tiny chips.
6. **Store tab**: definition rows (label `--c-fg-soft` 12px / value 13px): theme+version, languages (name chips), currencies (code + ★ default), contacts (tel/mailto links, teal), social (links, teal, open in new tab), app store links. Rows that have no data are omitted entirely.
7. **Tech tab**: grouped by category with 12px category label, each tech a chip (radius `--r-pill`, bg `--c-surface-alt`); `noTech` message when empty.
8. States (loading/restricted/error) keep their logic; restyle the loading state to show a teal spinner + `t('analyzing')` and (once Task 24 lands) the deep-scan hint key `analyzingSite` (ar: 'جاري فحص صفحات الموقع…', en: 'Scanning site pages…') — add the key now.

- [ ] **Step 1: Add the i18n keys to BOTH dictionaries** (parity test enforces).
- [ ] **Step 2: Restructure popup.tsx** into the banner + tab components above (small local components in the same file; keep `analyze`, message protocol, and state machine unchanged).
- [ ] **Step 3: Rewrite popup.css** implementing the layout contract with tokens only — no hardcoded colors outside the contract.
- [ ] **Step 4: Update Score.tsx band colors + tests** per point 5.
- [ ] **Step 5: Verify + commit** — `npx vitest run && npx tsc --noEmit && npm run build`.

```bash
git add -A && git commit -m "feat: Salla-styled tabbed popup

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 23: Automatic site crawler (content script)

**Files:**
- Create: `src/crawl.ts`
- Modify: `src/types.ts`, `src/content.ts`, `src/background.ts` (timeout), `tests/helpers/signals.ts`
- Test: `tests/crawl.test.ts`

**Interfaces:**
- Types added to `src/types.ts`:

```ts
export type PageType = 'product' | 'category' | 'policy' | 'faq' | 'about' | 'blog' | 'other';
export interface PageScan {
  url: string;
  pageType: PageType;
  ok: boolean;                    // fetch+parse succeeded
  title?: string;
  metaDescription?: string;
  h1Count: number;
  images: { total: number; withAlt: number };
  hasProductSchema: boolean;
  hasOffers: boolean;
  canonical: boolean;
  ogComplete: boolean;            // og:title + og:image + og:description
  textLength: number;
}
```

`PageSignals` gains `pages: PageScan[]` (default `[]` — add to `makeSignals`).

- Produces: `discoverPages(currentUrl: string, anchors: {href:string;text:string}[], sitemapXml: string | null): {url: string; pageType: PageType}[]` (same-origin, deduped, excludes current URL, caps: product 4 / category 3 / policy 2 / faq 1 / about 1 / blog 1 — max 12 total) and `crawlPages(targets, fetchFn, parseFn, budgetMs = 12_000, concurrency = 3): Promise<PageScan[]>` (pure: fetch/parse injected for testability).

- [ ] **Step 1: Write failing tests** — `tests/crawl.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { discoverPages, crawlPages, classifyUrl } from '../src/crawl';

const A = (href: string, text = '') => ({ href, text });

describe('classifyUrl', () => {
  it('classifies by path and anchor text', () => {
    expect(classifyUrl('https://x.sa/products/perfume-1', '')).toBe('product');
    expect(classifyUrl('https://x.sa/p123456', '')).toBe('product');
    expect(classifyUrl('https://x.sa/category/oud', '')).toBe('category');
    expect(classifyUrl('https://x.sa/collections/all', '')).toBe('category');
    expect(classifyUrl('https://x.sa/page/shipping-policy', 'سياسة الشحن')).toBe('policy');
    expect(classifyUrl('https://x.sa/faq', '')).toBe('faq');
    expect(classifyUrl('https://x.sa/about', 'من نحن')).toBe('about');
    expect(classifyUrl('https://x.sa/blog/post-1', '')).toBe('blog');
    expect(classifyUrl('https://x.sa/random', '')).toBe('other');
  });
});

describe('discoverPages', () => {
  it('same-origin only, deduped, capped per type, excludes current url', () => {
    const anchors = [
      A('/products/a'), A('/products/b'), A('/products/c'), A('/products/d'),
      A('/products/e'), A('/products/a'),                       // dup + over cap
      A('https://other.example/products/x'),                    // cross-origin
      A('/category/one'), A('/faq', 'الأسئلة الشائعة'), A('/about'),
      A('/'),                                                   // current page
    ];
    const out = discoverPages('https://x.sa/', anchors, null);
    const products = out.filter(t => t.pageType === 'product');
    expect(products.length).toBe(4);
    expect(out.every(t => t.url.startsWith('https://x.sa/'))).toBe(true);
    expect(out.some(t => t.url === 'https://x.sa/')).toBe(false);
    expect(new Set(out.map(t => t.url)).size).toBe(out.length);
  });
  it('fills product slots from sitemap when anchors lack them', () => {
    const sitemap = `<?xml version="1.0"?><urlset>
      <url><loc>https://x.sa/products/s1</loc></url>
      <url><loc>https://x.sa/products/s2</loc></url>
      <url><loc>https://x.sa/blog/post</loc></url></urlset>`;
    const out = discoverPages('https://x.sa/', [], sitemap);
    expect(out.filter(t => t.pageType === 'product').length).toBe(2);
    expect(out.filter(t => t.pageType === 'blog').length).toBe(1);
  });
});

describe('crawlPages', () => {
  const target = (n: string, pageType = 'product' as const) => ({ url: `https://x.sa/${n}`, pageType });
  const goodHtml = `<html><head><title>t</title><meta name="description" content="d">
    <link rel="canonical" href="https://x.sa/p"><meta property="og:title" content="x">
    <meta property="og:image" content="x"><meta property="og:description" content="x">
    <script type="application/ld+json">{"@type":"Product","offers":{"price":"1"}}</script>
    </head><body><h1>h</h1><img alt="a"><p>${'نص '.repeat(100)}</p></body></html>`;

  it('produces PageScan entries from fetched html', async () => {
    const scans = await crawlPages([target('a')], async () => goodHtml,
      html => new DOMParser().parseFromString(html, 'text/html'));
    expect(scans[0]).toMatchObject({
      ok: true, pageType: 'product', title: 't', h1Count: 1,
      hasProductSchema: true, hasOffers: true, canonical: true, ogComplete: true,
    });
    expect(scans[0].images).toEqual({ total: 1, withAlt: 1 });
  });
  it('a failed fetch yields ok:false and does not break the batch', async () => {
    const scans = await crawlPages([target('a'), target('b')],
      async url => { if (url.endsWith('/a')) throw new Error('down'); return goodHtml; },
      html => new DOMParser().parseFromString(html, 'text/html'));
    expect(scans.find(s => s.url.endsWith('/a'))!.ok).toBe(false);
    expect(scans.find(s => s.url.endsWith('/b'))!.ok).toBe(true);
  });
  it('stops launching new fetches after the budget elapses', async () => {
    let calls = 0;
    const scans = await crawlPages(
      Array.from({ length: 8 }, (_, i) => target(String(i))),
      async () => { calls++; await new Promise(r => setTimeout(r, 30)); return goodHtml; },
      html => new DOMParser().parseFromString(html, 'text/html'),
      50, 2);
    expect(calls).toBeLessThan(8);
    expect(scans.length).toBeLessThan(8);
  });
});
```

(Test file needs `// @vitest-environment happy-dom` at the top for DOMParser.)

- [ ] **Step 2: Run to verify failure**, then **Step 3: Implement `src/crawl.ts`**:

```ts
import type { PageScan, PageType } from './types';

const RULES: [PageType, RegExp][] = [
  ['product', /\/(products?|item)\/|\/p\d|\/p\/|منتج/i],
  ['category', /\/(category|categories|collections?|cat)\//i],
  ['policy', /policy|سياسة|terms|شروط|shipping|شحن|return|استرجاع/i],
  ['faq', /faq|الأسئلة|اسئلة/i],
  ['about', /about|من-نحن|من_نحن|عن-المتجر/i],
  ['blog', /\/blog|\/news|مقالات|مدونة/i],
];

export function classifyUrl(url: string, anchorText: string): PageType {
  const hay = `${url} ${anchorText}`;
  for (const [type, re] of RULES) if (re.test(hay)) return type;
  return 'other';
}

const CAPS: Record<PageType, number> = {
  product: 4, category: 3, policy: 2, faq: 1, about: 1, blog: 1, other: 0,
};

export function discoverPages(
  currentUrl: string,
  anchors: { href: string; text: string }[],
  sitemapXml: string | null,
): { url: string; pageType: PageType }[] {
  const origin = new URL(currentUrl).origin;
  const current = new URL(currentUrl).href;
  const counts: Record<PageType, number> = { product: 0, category: 0, policy: 0, faq: 0, about: 0, blog: 0, other: 0 };
  const seen = new Set<string>();
  const out: { url: string; pageType: PageType }[] = [];

  const consider = (rawUrl: string, text: string) => {
    let abs: URL;
    try { abs = new URL(rawUrl, origin); } catch { return; }
    if (abs.origin !== origin) return;
    abs.hash = '';
    const url = abs.href;
    if (url === current || seen.has(url)) return;
    const pageType = classifyUrl(url, text);
    if (counts[pageType] >= CAPS[pageType]) return;
    seen.add(url);
    counts[pageType]++;
    out.push({ url, pageType });
  };

  for (const a of anchors) consider(a.href, a.text);
  if (sitemapXml) {
    for (const m of sitemapXml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) consider(m[1], '');
  }
  return out;
}

export async function crawlPages(
  targets: { url: string; pageType: PageType }[],
  fetchFn: (url: string) => Promise<string>,
  parseFn: (html: string) => Document,
  budgetMs = 12_000,
  concurrency = 3,
): Promise<PageScan[]> {
  const deadline = Date.now() + budgetMs;
  const queue = [...targets];
  const scans: PageScan[] = [];

  const scanOne = async (t: { url: string; pageType: PageType }): Promise<PageScan> => {
    try {
      const doc = parseFn(await fetchFn(t.url));
      const metas = (sel: string) => doc.querySelector(sel)?.getAttribute('content') ?? undefined;
      const imgs = Array.from(doc.querySelectorAll('img'));
      const ld = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'))
        .map(s => s.textContent || '').join('\n');
      return {
        url: t.url, pageType: t.pageType, ok: true,
        title: doc.querySelector('title')?.textContent?.trim() || undefined,
        metaDescription: metas('meta[name="description"]'),
        h1Count: doc.querySelectorAll('h1').length,
        images: { total: imgs.length, withAlt: imgs.filter(i => (i.getAttribute('alt') || '').trim()).length },
        hasProductSchema: ld.includes('"Product"'),
        hasOffers: ld.includes('"offers"'),
        canonical: !!doc.querySelector('link[rel="canonical"]'),
        ogComplete: !!(metas('meta[property="og:title"]') && metas('meta[property="og:image"]') && metas('meta[property="og:description"]')),
        textLength: (doc.body?.textContent || '').replace(/\s+/g, ' ').trim().length,
      };
    } catch {
      return {
        url: t.url, pageType: t.pageType, ok: false, h1Count: 0,
        images: { total: 0, withAlt: 0 }, hasProductSchema: false, hasOffers: false,
        canonical: false, ogComplete: false, textLength: 0,
      };
    }
  };

  const workers = Array.from({ length: concurrency }, async () => {
    while (queue.length && Date.now() < deadline) {
      const t = queue.shift()!;
      scans.push(await scanOne(t));
    }
  });
  await Promise.all(workers);
  return scans;
}
```

- [ ] **Step 4: Wire into `src/content.ts`** — after `collectWellKnown`, before sendMessage:

```ts
import { discoverPages, crawlPages } from './crawl';
// ...
try {
  const targets = discoverPages(location.href, signals.anchors, signals.fetched.robots ? null : null);
  // sitemap content: reuse robots' Sitemap hint is not fetched — pass the sitemap body when we have it
  const sitemapBody = null; // sitemap XML body is not retained by collectWellKnown; anchors are the primary source
  const pageFetch = async (url: string) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6_000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, credentials: 'omit' });
      if (!res.ok) throw new Error(String(res.status));
      return await res.text();
    } finally { clearTimeout(timer); }
  };
  signals.pages = await crawlPages(targets, pageFetch, html => new DOMParser().parseFromString(html, 'text/html'));
  if (signals.pages.some(p => !p.ok)) signals.warnings.push(`site scan: ${signals.pages.filter(p => !p.ok).length} page(s) failed`);
} catch {
  signals.warnings.push('site scan failed');
  signals.pages = [];
}
```

NOTE to implementer: also change `collectWellKnown` (src/collect.ts) to RETAIN the sitemap body — extend its return to `{ robots, sitemapOk, llms, sitemapBody: string | null }` (add `sitemapBody` to `PageSignals['fetched']` in types + makeSignals default null + update the existing collect-wellknown tests' toEqual objects) and pass `signals.fetched.sitemapBody` as `discoverPages`'s third argument instead of the null placeholder above.

- [ ] **Step 5: Raise the analyze timeout** — `src/background.ts`: `ANALYZE_TIMEOUT_MS = 35_000`.

- [ ] **Step 6: Verify + commit** — `npx vitest run && npx tsc --noEmit && npm run build`.

```bash
git add -A && git commit -m "feat: automatic same-origin site crawler in content script

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 24: Site-wide aggregation + report expansion

**Files:**
- Create: `src/score/site.ts`
- Modify: `src/types.ts`, `src/background.ts`, `src/report/report.tsx`, `src/report/report.css`, `src/popup/popup.tsx` (pages-scanned chip + `analyzingSite` hint), `src/i18n/ar.ts`, `src/i18n/en.ts`
- Test: `tests/score/site.test.ts`

**Interfaces:**
- Types:

```ts
export interface PageIssue { url: string; pageType: PageType; issue: string }  // issue = i18n key
export interface SiteReport {
  pagesScanned: number;
  pagesFailed: number;
  byType: Partial<Record<PageType, { count: number; avgScore: number }>>;
  productSchemaCoverage: number | null;   // 0..1 over product pages, null if none scanned
  altCoverage: number | null;             // aggregate withAlt/total over all scanned pages
  duplicateTitles: string[][];            // groups of URLs sharing one title
  missingDescriptions: string[];          // urls
  pageScores: { url: string; pageType: PageType; score: number; topIssue?: string }[];
}
```

`AnalysisResult` gains `site?: SiteReport` (optional — old stored results guard).

- Produces: `buildSiteReport(pages: PageScan[]): SiteReport | undefined` (undefined when no pages scanned). Per-page score = 100 × passed/applicable over these page checks: title present & ≤60 (w2), metaDescription present (w2), exactly one h1 (w1), alt ratio ≥0.8 (w1), canonical (w1), ogComplete (w1), product pages only: hasProductSchema (w3) and hasOffers (w1). `topIssue` = highest-weight failed check's i18n key (`site.issue.title`, `site.issue.description`, `site.issue.h1`, `site.issue.alt`, `site.issue.canonical`, `site.issue.og`, `site.issue.productSchema`, `site.issue.offers`).

- [ ] **Step 1: Failing tests** — `tests/score/site.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { buildSiteReport } from '../../src/score/site';
import type { PageScan } from '../../src/types';

const page = (over: Partial<PageScan>): PageScan => ({
  url: 'https://x.sa/p', pageType: 'product', ok: true, title: 'عنوان جيد للمنتج',
  metaDescription: 'وصف', h1Count: 1, images: { total: 10, withAlt: 9 },
  hasProductSchema: true, hasOffers: true, canonical: true, ogComplete: true,
  textLength: 900, ...over,
});

describe('buildSiteReport', () => {
  it('undefined when nothing scanned', () => {
    expect(buildSiteReport([])).toBeUndefined();
  });
  it('perfect product page scores 100; coverage aggregates', () => {
    const r = buildSiteReport([page({}), page({ url: 'https://x.sa/p2', hasProductSchema: false, hasOffers: false })])!;
    expect(r.pagesScanned).toBe(2);
    expect(r.productSchemaCoverage).toBe(0.5);
    expect(r.pageScores[0].score).toBe(100);
    expect(r.pageScores[1].score).toBeLessThan(100);
    expect(r.pageScores[1].topIssue).toBe('site.issue.productSchema');
  });
  it('detects duplicate titles and missing descriptions; failed pages counted not scored', () => {
    const r = buildSiteReport([
      page({ url: 'https://x.sa/a', title: 'نفس العنوان' }),
      page({ url: 'https://x.sa/b', title: 'نفس العنوان', metaDescription: undefined }),
      page({ url: 'https://x.sa/c', ok: false }),
    ])!;
    expect(r.duplicateTitles).toEqual([['https://x.sa/a', 'https://x.sa/b']]);
    expect(r.missingDescriptions).toEqual(['https://x.sa/b']);
    expect(r.pagesFailed).toBe(1);
    expect(r.pageScores.length).toBe(2);
  });
  it('altCoverage aggregates across pages; null when no images', () => {
    const r = buildSiteReport([
      page({ images: { total: 5, withAlt: 5 } }),
      page({ url: 'https://x.sa/2', images: { total: 5, withAlt: 0 } }),
    ])!;
    expect(r.altCoverage).toBe(0.5);
    expect(buildSiteReport([page({ images: { total: 0, withAlt: 0 } })])!.altCoverage).toBeNull();
  });
});
```

- [ ] **Step 2–3: Implement `src/score/site.ts`** (pure; follow the check table above exactly — same shape as the engine: weight-summed ratio, rounded):

```ts
import type { PageScan, PageType, SiteReport } from '../types';

type PageCheck = { key: string; weight: number; productOnly?: boolean; pass(p: PageScan): boolean };

const PAGE_CHECKS: PageCheck[] = [
  { key: 'site.issue.title', weight: 2, pass: p => !!p.title && p.title.length <= 60 },
  { key: 'site.issue.description', weight: 2, pass: p => !!p.metaDescription },
  { key: 'site.issue.h1', weight: 1, pass: p => p.h1Count === 1 },
  { key: 'site.issue.alt', weight: 1, pass: p => p.images.total === 0 || p.images.withAlt / p.images.total >= 0.8 },
  { key: 'site.issue.canonical', weight: 1, pass: p => p.canonical },
  { key: 'site.issue.og', weight: 1, pass: p => p.ogComplete },
  { key: 'site.issue.productSchema', weight: 3, productOnly: true, pass: p => p.hasProductSchema },
  { key: 'site.issue.offers', weight: 1, productOnly: true, pass: p => p.hasOffers },
];

export function buildSiteReport(pages: PageScan[]): SiteReport | undefined {
  if (!pages.length) return undefined;
  const okPages = pages.filter(p => p.ok);

  const pageScores = okPages.map(p => {
    const applicable = PAGE_CHECKS.filter(c => !c.productOnly || p.pageType === 'product');
    const denom = applicable.reduce((a, c) => a + c.weight, 0);
    const failed = applicable.filter(c => !c.pass(p));
    const score = Math.round(100 * (denom - failed.reduce((a, c) => a + c.weight, 0)) / denom);
    const top = failed.sort((a, b) => b.weight - a.weight)[0];
    return { url: p.url, pageType: p.pageType, score, topIssue: top?.key };
  });

  const byType: SiteReport['byType'] = {};
  for (const s of pageScores) {
    const t = (byType[s.pageType] ??= { count: 0, avgScore: 0 });
    t.avgScore = Math.round((t.avgScore * t.count + s.score) / (t.count + 1));
    t.count++;
  }

  const products = okPages.filter(p => p.pageType === 'product');
  const totalImgs = okPages.reduce((a, p) => a + p.images.total, 0);

  const titleGroups = new Map<string, string[]>();
  for (const p of okPages) if (p.title) {
    titleGroups.set(p.title, [...(titleGroups.get(p.title) ?? []), p.url]);
  }

  return {
    pagesScanned: pages.length,
    pagesFailed: pages.length - okPages.length,
    byType,
    productSchemaCoverage: products.length ? products.filter(p => p.hasProductSchema).length / products.length : null,
    altCoverage: totalImgs ? okPages.reduce((a, p) => a + p.images.withAlt, 0) / totalImgs : null,
    duplicateTitles: [...titleGroups.values()].filter(g => g.length > 1),
    missingDescriptions: okPages.filter(p => !p.metaDescription).map(p => p.url),
    pageScores,
  };
}
```

- [ ] **Step 4: Wire background** — `src/background.ts`: `import { buildSiteReport } from './score/site';` and add `site: buildSiteReport(signals.pages),` to the result object.

- [ ] **Step 5: Report UI section** (after the score dashboard, before the check groups) — Salla-styled:
  - Summary stat cards row (radius `--r-card`, shadow `--shadow-sm`): صفحات مفحوصة (pagesScanned, failed as muted suffix), تغطية مخطط المنتج (productSchemaCoverage as %), تغطية النصوص البديلة (altCoverage %), each with the value 24/700 teal.
  - Per-page table: page path (URL minus origin, dir="ltr"), pageType label (i18n keys `pagetype_product` المنتجات/Products, `pagetype_category` التصنيفات/Categories, `pagetype_policy` السياسات/Policies, `pagetype_faq` الأسئلة/FAQ, `pagetype_about` من نحن/About, `pagetype_blog` المدونة/Blog, `pagetype_other` أخرى/Other), score chip colored by gradeColor, topIssue localized.
  - Callouts (mint-lightest card, teal text) for duplicateTitles groups and missingDescriptions when non-empty.
  - i18n keys (both dictionaries): `siteScan` (فحص صفحات الموقع/Site pages scan), `schemaCoverage` (تغطية مخطط المنتج/Product schema coverage), `altCoverageLabel` (تغطية النصوص البديلة/Image alt coverage), `dupTitles` (عناوين مكررة/Duplicate titles), `missingDesc` (صفحات بدون وصف/Pages missing descriptions), `page` (الصفحة/Page), `type` (النوع/Type), `topIssueLabel` (أهم مشكلة/Top issue), `scanFailedPages` (صفحات تعذر فحصها/pages could not be scanned), plus the 8 `site.issue.*` keys (title: 'العنوان مفقود أو طويل'/'Title missing or too long', description: 'وصف الميتا مفقود'/'Missing meta description', h1: 'عنوان H1 غير سليم'/'H1 missing or duplicated', alt: 'نصوص بديلة ناقصة'/'Missing image alt texts', canonical: 'وسم canonical مفقود'/'Missing canonical tag', og: 'وسوم Open Graph ناقصة'/'Incomplete Open Graph tags', productSchema: 'مخطط المنتج مفقود'/'Missing Product schema', offers: 'مخطط المنتج بدون سعر'/'Product schema without offers') and the 7 `pagetype_*` keys.
  - Popup: pages-scanned chip on Overview tab (from Task 22's contract) now reads `result.site?.pagesScanned`.

- [ ] **Step 6: Restyle report page shell to Salla tokens** — report.css: page background `--c-surface-alt`; cards radius `--r-card` shadow `--shadow-sm`; h2 in `--c-primary`; buttons as ghost pills; status colors from tokens; table row status icons use the Salla status colors; keep print styles.

- [ ] **Step 7: Verify + commit** — `npx vitest run && npx tsc --noEmit && npm run build`.

```bash
git add -A && git commit -m "feat: site-wide scan report and Salla-styled report page

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 25: v1.1 verification + review

- [ ] Full gates: `npx vitest run && npx tsc --noEmit && npm run build`.
- [ ] Update README feature list (tabbed popup, site scan, Salla design) and add the new smoke items: deep scan populates the site section on laverne.com; popup tabs all render in both languages; platform logos show for Shopify/WordPress test sites; toolbar icon visible.
- [ ] Commit; then whole-delta code review (dispatched by the controller) and fix wave as needed.

---

### Task 26: Evidence expansion — probe globals + response headers

**Files:**
- Modify: `src/types.ts`, `src/probe.ts`, `src/collect.ts`, `src/content.ts`, `tests/helpers/signals.ts`
- Test: `tests/probe-shape.test.ts` (extend), `tests/collect-headers.test.ts` (new)

**Interfaces:**
- Types added to `src/types.ts`:

```ts
export interface ProbeStack {
  globals: string[];                  // canonical tech names whose global exists
  versions: Record<string, string>;   // canonical tech name -> version string
}
```

`ProbeData` gains `stack?: ProbeStack | null`. `PageSignals['fetched']` gains `headers: Record<string, string> | null` (lowercased header names).

- Produces: `readPlatformGlobals(win)` additionally fills `data.stack`; `collectHeaders(url: string): Promise<Record<string, string> | null>` exported from `src/collect.ts`.

- [ ] **Step 1: Extend the probe** — in `src/probe.ts`, add above the existing platform reads and call it from `readPlatformGlobals`:

```ts
/** name -> (win) => true | version string. Every accessor is called inside its own try/catch. */
const GLOBAL_PROBES: [string, (w: any) => unknown][] = [
  ['jQuery', w => w.jQuery?.fn?.jquery ?? !!w.jQuery],
  ['AngularJS', w => w.angular?.version?.full ?? !!w.angular],
  ['Angular', w => !!w.ng?.probe || !!document.querySelector('[ng-version]')],
  ['Vue.js', w => w.Vue?.version ?? !!w.Vue ?? !!w.__VUE__],
  ['React', w => !!w.React?.version ? w.React.version : (!!w.__REACT_DEVTOOLS_GLOBAL_HOOK__ || !!document.querySelector('[data-reactroot],#__next'))],
  ['Next.js', w => w.__NEXT_DATA__?.buildId ? true : !!w.next],
  ['Nuxt', w => !!w.__NUXT__ || !!w.$nuxt],
  ['Svelte', w => !!w.__svelte || !!document.querySelector('[class*="svelte-"]')],
  ['Alpine.js', w => w.Alpine?.version ?? !!w.Alpine],
  ['Ember.js', w => w.Ember?.VERSION ?? !!w.Ember],
  ['Backbone.js', w => w.Backbone?.VERSION ?? !!w.Backbone],
  ['Lodash', w => w._?.VERSION ?? undefined],
  ['Moment.js', w => w.moment?.version ?? !!w.moment],
  ['Axios', w => !!w.axios],
  ['Swiper', w => !!w.Swiper],
  ['GSAP', w => w.gsap?.version ?? !!w.gsap],
  ['Three.js', w => w.THREE?.REVISION ?? !!w.THREE],
  ['Chart.js', w => w.Chart?.version ?? !!w.Chart],
  ['Leaflet', w => w.L?.version ?? !!w.L?.map],
  ['Mapbox GL', w => w.mapboxgl?.version ?? !!w.mapboxgl],
  ['Google Maps', w => !!w.google?.maps],
  ['Google Tag Manager', w => !!w.google_tag_manager || !!w.dataLayer],
  ['gtag.js', w => !!w.gtag],
  ['Meta Pixel', w => !!w.fbq],
  ['TikTok Pixel', w => !!w.ttq],
  ['Snap Pixel', w => !!w.snaptr],
  ['Twitter Pixel', w => !!w.twq],
  ['Hotjar', w => !!w.hj],
  ['Microsoft Clarity', w => !!w.clarity],
  ['Mixpanel', w => !!w.mixpanel],
  ['Amplitude', w => !!w.amplitude],
  ['Segment', w => !!w.analytics?.track],
  ['Sentry', w => !!w.Sentry],
  ['Stripe', w => !!w.Stripe],
  ['PayPal', w => !!w.paypal],
  ['Intercom', w => !!w.Intercom],
  ['Zendesk', w => !!w.zE],
  ['Tawk.to', w => !!w.Tawk_API],
  ['Crisp', w => !!w.$crisp],
  ['Klaviyo', w => !!w.klaviyo || !!w._learnq],
  ['Mailchimp', w => !!w.mcjs || !!w.dojoConfig?.mc],
  ['OneSignal', w => !!w.OneSignal],
  ['Optimizely', w => !!w.optimizely],
  ['VWO', w => !!w.VWO || !!w._vwo_code],
  ['Cloudflare Turnstile', w => !!w.turnstile],
  ['reCAPTCHA', w => !!w.grecaptcha],
  ['Bootstrap', w => w.bootstrap?.Tooltip?.VERSION ?? !!w.bootstrap],
  ['Tailwind (runtime)', w => !!w.tailwind],
  ['Salla Twilight', w => !!w.Salla],
  ['Shopify', w => !!w.Shopify],
  ['Zid', w => !!w.zid || !!w.zid_store_id],
];

export function readStack(win: any): ProbeStack {
  const globals: string[] = [];
  const versions: Record<string, string> = {};
  for (const [name, probe] of GLOBAL_PROBES) {
    try {
      const v = probe(win);
      if (!v) continue;
      globals.push(name);
      if (typeof v === 'string' && v.length < 24) versions[name] = v;
    } catch { /* one bad global never stops the sweep */ }
  }
  return { globals, versions };
}
```

and inside `readPlatformGlobals`: `try { data.stack = readStack(win); } catch { data.stack = null; }`.

- [ ] **Step 2: Extend the probe test** — add to `tests/probe-shape.test.ts`:

```ts
import { readStack } from '../src/probe';

describe('readStack', () => {
  it('collects globals and versions, skipping absent ones', () => {
    const s = readStack({ jQuery: { fn: { jquery: '3.6.0' } }, fbq: () => {}, Swiper: {} });
    expect(s.globals).toContain('jQuery');
    expect(s.globals).toContain('Meta Pixel');
    expect(s.globals).toContain('Swiper');
    expect(s.versions.jQuery).toBe('3.6.0');
    expect(s.globals).not.toContain('React');
  });
  it('a throwing global does not stop the sweep', () => {
    const win: any = { Swiper: {} };
    Object.defineProperty(win, 'jQuery', { get() { throw new Error('boom'); } });
    expect(readStack(win).globals).toContain('Swiper');
  });
  it('readPlatformGlobals attaches the stack', () => {
    expect(readPlatformGlobals({ Shopify: { shop: 'x' } }).stack?.globals).toContain('Shopify');
  });
});
```

(`readStack` references `document` for React/Angular/Svelte DOM markers — the test env is node here, so those accessors throw and are swallowed; that is the behaviour under test in case 2. Keep `// @vitest-environment happy-dom` off this file so the throw path is exercised, and guard the DOM reads with `typeof document !== 'undefined' &&` so real pages behave.)

- [ ] **Step 3: Header collection** — add to `src/collect.ts`:

```ts
const HEADERS_OF_INTEREST = [
  'server', 'x-powered-by', 'via', 'x-cache', 'cf-ray', 'cf-cache-status',
  'x-vercel-id', 'x-amz-cf-id', 'x-nf-request-id', 'x-github-request-id',
  'fly-request-id', 'x-drupal-cache', 'x-shopify-stage', 'x-litespeed-cache',
  'x-generator', 'content-security-policy', 'strict-transport-security',
  'x-frame-options', 'content-type',
];

export async function collectHeaders(url: string): Promise<Record<string, string> | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5_000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, credentials: 'omit', cache: 'no-store' });
    const out: Record<string, string> = {};
    for (const h of HEADERS_OF_INTEREST) {
      const v = res.headers.get(h);
      if (v) out[h] = v.slice(0, 200);
    }
    return out;
  } catch { return null; }
  finally { clearTimeout(timer); }
}
```

- [ ] **Step 4: Failing test then verify** — `tests/collect-headers.test.ts`:

```ts
import { describe, it, expect, vi, afterEach } from 'vitest';
import { collectHeaders } from '../src/collect';

const withHeaders = (h: Record<string, string>) => ({
  headers: { get: (k: string) => h[k.toLowerCase()] ?? null },
}) as unknown as Response;

describe('collectHeaders', () => {
  afterEach(() => { vi.restoreAllMocks(); /* @ts-expect-error cleanup */ delete globalThis.fetch; });

  it('keeps only headers of interest, lowercased keys', async () => {
    globalThis.fetch = vi.fn(async () => withHeaders({
      server: 'cloudflare', 'cf-ray': 'abc', 'x-powered-by': 'Next.js',
      'set-cookie': 'secret=1',
    })) as unknown as typeof fetch;
    const h = await collectHeaders('https://x.sa/');
    expect(h).toEqual({ server: 'cloudflare', 'cf-ray': 'abc', 'x-powered-by': 'Next.js' });
    expect(h!['set-cookie']).toBeUndefined();
  });
  it('returns null when the request fails, never throws', async () => {
    globalThis.fetch = vi.fn(async () => { throw new Error('down'); }) as unknown as typeof fetch;
    await expect(collectHeaders('https://x.sa/')).resolves.toBeNull();
  });
  it('truncates absurdly long header values', async () => {
    globalThis.fetch = vi.fn(async () => withHeaders({ server: 'x'.repeat(500) })) as unknown as typeof fetch;
    expect((await collectHeaders('https://x.sa/'))!.server.length).toBe(200);
  });
});
```

- [ ] **Step 5: Wire content.ts** — after the existing `collectWellKnown` call:

```ts
    try {
      signals.fetched.headers = await collectHeaders(location.href);
    } catch { signals.warnings.push('header probe failed'); }
```

Add `headers: null` to the `fetched` literal in `collectSignals`, to `makeSignals`, and to the `fetched` literals in `tests/collect-wellknown.test.ts` (its `toEqual` objects) and any other test constructing `fetched` inline.

- [ ] **Step 6: Verify + commit** — `npx vitest run && npx tsc --noEmit && npm run build`.

```bash
git add -A && git commit -m "feat: probe global sweep and response-header collection

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 27: Technology fingerprint engine

**Files:**
- Create: `src/analyze/techRules.ts`
- Rewrite: `src/analyze/tech.ts`
- Modify: `src/types.ts` (TechCategory + TechItem; `StoreProfile.tech: TechItem[]`)
- Test: `tests/analyze/tech.test.ts` (rewrite)

**Interfaces:**
- Types:

```ts
export type TechCategory =
  | 'platform' | 'framework' | 'cms' | 'js-library' | 'ui-framework'
  | 'hosting' | 'cdn' | 'server' | 'analytics' | 'pixel' | 'tag-manager'
  | 'chat' | 'payment' | 'bnpl' | 'shipping' | 'reviews' | 'search'
  | 'email-marketing' | 'ab-testing' | 'error-tracking' | 'consent'
  | 'fonts' | 'video' | 'maps' | 'security' | 'other';

export interface TechItem {
  name: string;
  category: TechCategory;
  version?: string;
  confidence: number;   // 0..1
  evidence: string;     // short human-readable reason
  ids?: string[];       // tracking ids where extractable
}
```

`StoreProfile.tech` becomes `TechItem[]`.

- Produces: `TECH_RULES: TechRule[]` from `techRules.ts` and `analyzeTech(s: PageSignals): TechItem[]` — merged, deduped by name, sorted by category order then name; version from probe versions when present; ids attached from the extractors.

- [ ] **Step 1: Write `src/analyze/techRules.ts`** — url/meta/header/global rules. `url` matches script srcs AND link hrefs; `inline` matches the inline-script sample; `header` is `[headerName, RegExp]`; `global` is a probe global name; `meta` matches the generator meta.

```ts
import type { TechCategory } from '../types';

export interface TechRule {
  name: string;
  category: TechCategory;
  url?: RegExp;
  inline?: RegExp;
  meta?: RegExp;
  header?: [string, RegExp];
  global?: string;
  tag?: RegExp;          // custom element tag names
}

export const TECH_RULES: TechRule[] = [
  // ---- platforms (complement, never override, the detectors)
  { name: 'Salla', category: 'platform', url: /cdn\.(salla\.sa|assets\.salla\.network)/, global: 'Salla Twilight' },
  { name: 'Shopify', category: 'platform', url: /cdn\.shopify\.com|\/cdn\/shop\//, global: 'Shopify', header: ['x-shopify-stage', /./] },
  { name: 'Zid', category: 'platform', url: /(zid\.store|zid\.sa)\//, global: 'Zid' },
  { name: 'WooCommerce', category: 'platform', url: /plugins\/woocommerce/, meta: /woocommerce/i },
  { name: 'WordPress', category: 'cms', url: /\/wp-(content|includes)\//, meta: /wordpress/i },
  { name: 'Webflow', category: 'cms', url: /assets\.website-files\.com|uploads-ssl\.webflow\.com/, meta: /webflow/i },
  { name: 'Wix', category: 'cms', url: /static\.parastorage\.com|wixstatic\.com/, meta: /wix\.com/i },
  { name: 'Squarespace', category: 'cms', url: /squarespace\.com|sqspcdn\.com/, meta: /squarespace/i },
  { name: 'Drupal', category: 'cms', meta: /drupal/i, header: ['x-drupal-cache', /./] },
  { name: 'Ghost', category: 'cms', meta: /ghost/i },
  { name: 'Magento', category: 'platform', inline: /mage-init|Magento_/, meta: /magento/i },
  { name: 'BigCommerce', category: 'platform', url: /cdn\d*\.bigcommerce\.com/ },
  { name: 'PrestaShop', category: 'platform', inline: /prestashop/i, meta: /prestashop/i },
  { name: 'Odoo', category: 'platform', meta: /odoo/i },

  // ---- frameworks / libraries (global-driven so versions come through)
  { name: 'Next.js', category: 'framework', global: 'Next.js', header: ['x-powered-by', /next\.js/i] },
  { name: 'Nuxt', category: 'framework', global: 'Nuxt' },
  { name: 'React', category: 'ui-framework', global: 'React' },
  { name: 'Vue.js', category: 'ui-framework', global: 'Vue.js' },
  { name: 'Angular', category: 'ui-framework', global: 'Angular' },
  { name: 'AngularJS', category: 'ui-framework', global: 'AngularJS' },
  { name: 'Svelte', category: 'ui-framework', global: 'Svelte' },
  { name: 'Alpine.js', category: 'js-library', global: 'Alpine.js' },
  { name: 'jQuery', category: 'js-library', global: 'jQuery', url: /jquery[.-]/i },
  { name: 'Lodash', category: 'js-library', global: 'Lodash' },
  { name: 'Moment.js', category: 'js-library', global: 'Moment.js' },
  { name: 'Axios', category: 'js-library', global: 'Axios' },
  { name: 'Swiper', category: 'js-library', global: 'Swiper', url: /swiper/i },
  { name: 'GSAP', category: 'js-library', global: 'GSAP' },
  { name: 'Three.js', category: 'js-library', global: 'Three.js' },
  { name: 'Chart.js', category: 'js-library', global: 'Chart.js' },
  { name: 'Bootstrap', category: 'ui-framework', global: 'Bootstrap', url: /bootstrap(\.min)?\.(js|css)/i },
  { name: 'Tailwind CSS', category: 'ui-framework', url: /tailwind/i },
  { name: 'Font Awesome', category: 'fonts', url: /fontawesome|font-awesome/i },
  { name: 'Google Fonts', category: 'fonts', url: /fonts\.(googleapis|gstatic)\.com/ },
  { name: 'Laravel', category: 'framework', header: ['x-powered-by', /laravel/i], inline: /laravel|csrf-token/i },
  { name: 'ASP.NET', category: 'framework', header: ['x-powered-by', /asp\.net/i] },
  { name: 'PHP', category: 'server', header: ['x-powered-by', /php\/?[\d.]*/i] },

  // ---- hosting / cdn / server
  { name: 'Cloudflare', category: 'cdn', header: ['cf-ray', /./] },
  { name: 'Vercel', category: 'hosting', header: ['x-vercel-id', /./] },
  { name: 'Netlify', category: 'hosting', header: ['x-nf-request-id', /./] },
  { name: 'AWS CloudFront', category: 'cdn', header: ['x-amz-cf-id', /./] },
  { name: 'GitHub Pages', category: 'hosting', header: ['x-github-request-id', /./] },
  { name: 'Fly.io', category: 'hosting', header: ['fly-request-id', /./] },
  { name: 'Nginx', category: 'server', header: ['server', /nginx/i] },
  { name: 'Apache', category: 'server', header: ['server', /apache/i] },
  { name: 'LiteSpeed', category: 'server', header: ['server', /litespeed/i] },
  { name: 'Google Cloud', category: 'hosting', header: ['server', /gse|google frontend/i] },
  { name: 'jsDelivr', category: 'cdn', url: /cdn\.jsdelivr\.net/ },
  { name: 'unpkg', category: 'cdn', url: /unpkg\.com/ },
  { name: 'cdnjs', category: 'cdn', url: /cdnjs\.cloudflare\.com/ },

  // ---- analytics / tags / pixels
  { name: 'Google Tag Manager', category: 'tag-manager', url: /googletagmanager\.com\/gtm\.js/, global: 'Google Tag Manager' },
  { name: 'Google Analytics 4', category: 'analytics', url: /googletagmanager\.com\/gtag\/js|google-analytics\.com/, global: 'gtag.js' },
  { name: 'Meta Pixel', category: 'pixel', url: /connect\.facebook\.net/, global: 'Meta Pixel' },
  { name: 'TikTok Pixel', category: 'pixel', url: /analytics\.tiktok\.com/, global: 'TikTok Pixel' },
  { name: 'Snap Pixel', category: 'pixel', url: /sc-static\.net|tr\.snapchat\.com/, global: 'Snap Pixel' },
  { name: 'Twitter Pixel', category: 'pixel', global: 'Twitter Pixel' },
  { name: 'Hotjar', category: 'analytics', url: /static\.hotjar\.com/, global: 'Hotjar' },
  { name: 'Microsoft Clarity', category: 'analytics', url: /clarity\.ms/, global: 'Microsoft Clarity' },
  { name: 'Mixpanel', category: 'analytics', global: 'Mixpanel' },
  { name: 'Amplitude', category: 'analytics', global: 'Amplitude' },
  { name: 'Segment', category: 'analytics', url: /cdn\.segment\.com/, global: 'Segment' },
  { name: 'Snowplow', category: 'analytics', url: /snowplow/i },

  // ---- chat / support
  { name: 'Intercom', category: 'chat', url: /widget\.intercom\.io|js\.intercomcdn\.com/, global: 'Intercom' },
  { name: 'Zendesk', category: 'chat', url: /zdassets\.com|zopim\.com/, global: 'Zendesk' },
  { name: 'Tidio', category: 'chat', url: /code\.tidio\.co/ },
  { name: 'Tawk.to', category: 'chat', url: /embed\.tawk\.to/, global: 'Tawk.to' },
  { name: 'Crisp', category: 'chat', url: /client\.crisp\.chat/, global: 'Crisp' },
  { name: 'HubSpot', category: 'chat', url: /js\.hs-scripts\.com|hs-analytics/ },

  // ---- payments / BNPL (GCC-relevant)
  { name: 'Stripe', category: 'payment', url: /js\.stripe\.com/, global: 'Stripe' },
  { name: 'PayPal', category: 'payment', url: /paypal\.com\/sdk|paypalobjects/, global: 'PayPal' },
  { name: 'Tabby', category: 'bnpl', url: /tabby\.ai/ },
  { name: 'Tamara', category: 'bnpl', url: /tamara\.co/ },
  { name: 'Mada / Apple Pay', category: 'payment', inline: /applepay|ApplePaySession/i },
  { name: 'Moyasar', category: 'payment', url: /moyasar/i },
  { name: 'HyperPay', category: 'payment', url: /hyperpay/i },
  { name: 'Checkout.com', category: 'payment', url: /checkout\.com/ },
  { name: 'Mastercard/Visa 3DS', category: 'payment', url: /3dsecure|acs\./i },

  // ---- marketing / reviews / search / experiments
  { name: 'Klaviyo', category: 'email-marketing', url: /static\.klaviyo\.com/, global: 'Klaviyo' },
  { name: 'Mailchimp', category: 'email-marketing', url: /chimpstatic\.com|list-manage\.com/, global: 'Mailchimp' },
  { name: 'OneSignal', category: 'email-marketing', url: /cdn\.onesignal\.com/, global: 'OneSignal' },
  { name: 'Judge.me', category: 'reviews', url: /judge\.me/ },
  { name: 'Trustpilot', category: 'reviews', url: /trustpilot\.com/ },
  { name: 'Yotpo', category: 'reviews', url: /yotpo\.com/ },
  { name: 'Algolia', category: 'search', url: /algolia(net)?\.(com|io)/ },
  { name: 'Klevu', category: 'search', url: /klevu\.com/ },
  { name: 'Optimizely', category: 'ab-testing', url: /optimizely\.com/, global: 'Optimizely' },
  { name: 'VWO', category: 'ab-testing', url: /visualwebsiteoptimizer\.com/, global: 'VWO' },
  { name: 'Sentry', category: 'error-tracking', url: /browser\.sentry-cdn\.com|sentry\.io/, global: 'Sentry' },
  { name: 'Bugsnag', category: 'error-tracking', url: /bugsnag/i },
  { name: 'Cookiebot', category: 'consent', url: /cookiebot\.com/ },
  { name: 'OneTrust', category: 'consent', url: /onetrust|cookielaw\.org/ },

  // ---- media / maps / security
  { name: 'YouTube', category: 'video', url: /youtube\.com|ytimg\.com/ },
  { name: 'Vimeo', category: 'video', url: /vimeo\.com|vimeocdn/ },
  { name: 'Cloudinary', category: 'cdn', url: /res\.cloudinary\.com/ },
  { name: 'Google Maps', category: 'maps', url: /maps\.google(apis)?\.com/, global: 'Google Maps' },
  { name: 'Mapbox', category: 'maps', url: /api\.mapbox\.com/, global: 'Mapbox GL' },
  { name: 'Leaflet', category: 'maps', global: 'Leaflet' },
  { name: 'reCAPTCHA', category: 'security', url: /google\.com\/recaptcha|gstatic\.com\/recaptcha/, global: 'reCAPTCHA' },
  { name: 'Cloudflare Turnstile', category: 'security', url: /challenges\.cloudflare\.com/, global: 'Cloudflare Turnstile' },
  { name: 'HSTS', category: 'security', header: ['strict-transport-security', /./] },
  { name: 'Content Security Policy', category: 'security', header: ['content-security-policy', /./] },
];

export const CATEGORY_ORDER: TechCategory[] = [
  'platform', 'cms', 'framework', 'ui-framework', 'js-library',
  'hosting', 'cdn', 'server', 'tag-manager', 'analytics', 'pixel',
  'ab-testing', 'error-tracking', 'chat', 'payment', 'bnpl', 'shipping',
  'reviews', 'search', 'email-marketing', 'consent', 'fonts', 'video',
  'maps', 'security', 'other',
];
```

- [ ] **Step 2: Write failing tests** — `tests/analyze/tech.test.ts` (replace the file):

```ts
import { describe, it, expect } from 'vitest';
import { analyzeTech, extractTrackingIds } from '../../src/analyze/tech';
import { makeSignals } from '../helpers/signals';

const names = (s: Parameters<typeof makeSignals>[0]) => analyzeTech(makeSignals(s)).map(t => t.name);

describe('analyzeTech', () => {
  it('detects from script urls with evidence', () => {
    const t = analyzeTech(makeSignals({ scriptSrcs: ['https://static.klaviyo.com/onsite/js/klaviyo.js'] }));
    expect(t[0]).toMatchObject({ name: 'Klaviyo', category: 'email-marketing' });
    expect(t[0].evidence).toContain('klaviyo');
    expect(t[0].confidence).toBeGreaterThan(0);
  });
  it('detects from stylesheet link hrefs too', () => {
    expect(names({ linkHrefs: ['stylesheet|https://fonts.googleapis.com/css2?family=Cairo'] }))
      .toContain('Google Fonts');
  });
  it('detects from response headers', () => {
    const t = analyzeTech(makeSignals({
      fetched: { robots: null, sitemapOk: null, llms: null, sitemapBody: null,
        headers: { 'cf-ray': 'abc123', server: 'nginx', 'x-vercel-id': 'iad1' } },
    }));
    const n = t.map(x => x.name);
    expect(n).toContain('Cloudflare');
    expect(n).toContain('Nginx');
    expect(n).toContain('Vercel');
    expect(t.find(x => x.name === 'Cloudflare')!.evidence).toContain('cf-ray');
  });
  it('detects from probe globals and carries versions', () => {
    const t = analyzeTech(makeSignals({
      probe: { stack: { globals: ['jQuery', 'Next.js', 'React'], versions: { jQuery: '3.6.0' } } },
    }));
    expect(t.find(x => x.name === 'jQuery')).toMatchObject({ version: '3.6.0', confidence: 1 });
    expect(t.map(x => x.name)).toContain('Next.js');
  });
  it('detects from the generator meta tag', () => {
    expect(names({ metas: { generator: 'Drupal 10 (https://www.drupal.org)' } })).toContain('Drupal');
  });
  it('dedupes a tech found by several sources and keeps the strongest confidence', () => {
    const t = analyzeTech(makeSignals({
      scriptSrcs: ['https://connect.facebook.net/en_US/fbevents.js'],
      probe: { stack: { globals: ['Meta Pixel'], versions: {} } },
    }));
    expect(t.filter(x => x.name === 'Meta Pixel').length).toBe(1);
    expect(t.find(x => x.name === 'Meta Pixel')!.confidence).toBe(1);
  });
  it('sorts by category order', () => {
    const t = analyzeTech(makeSignals({
      scriptSrcs: ['https://static.hotjar.com/c/hotjar.js', 'https://cdn.jsdelivr.net/npm/x'],
    }));
    expect(t[0].name).toBe('jsDelivr');   // cdn precedes analytics
  });
  it('returns [] when nothing matches', () => {
    expect(analyzeTech(makeSignals())).toEqual([]);
  });
  it('keeps WhatsApp chat detection from anchors', () => {
    expect(names({ anchors: [{ href: 'https://wa.me/966500000000', text: 'واتساب' }] }))
      .toContain('WhatsApp chat');
  });
});

describe('extractTrackingIds', () => {
  it('pulls GA4, GTM, Ads, Meta, TikTok and Snap ids', () => {
    const s = makeSignals({
      scriptSrcs: ['https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ'],
      inlineScriptSample: `
        (function(){ 'GTM-WXYZ12'; gtag('config','AW-987654321');
        fbq('init','1234567890123'); ttq.load('CJKL9012MNOP');
        snaptr('init','abc-def-123'); })();`,
    });
    const ids = extractTrackingIds(s);
    expect(ids['Google Analytics 4']).toContain('G-ABC123XYZ');
    expect(ids['Google Tag Manager']).toContain('GTM-WXYZ12');
    expect(ids['Google Ads']).toContain('AW-987654321');
    expect(ids['Meta Pixel']).toContain('1234567890123');
    expect(ids['TikTok Pixel']).toContain('CJKL9012MNOP');
    expect(ids['Snap Pixel']).toContain('abc-def-123');
  });
  it('is empty when no ids are present', () => {
    expect(extractTrackingIds(makeSignals())).toEqual({});
  });
});
```

- [ ] **Step 3: Run to verify failure**, then **Step 4: rewrite `src/analyze/tech.ts`**:

```ts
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
```

- [ ] **Step 5: Update consumers** — `src/analyze/profile.ts` needs no change (still `analyzeTech(s)`). Popup/report currently render `x.name` only; they compile unchanged. Verify with tsc.

- [ ] **Step 6: Verify + commit** — `npx vitest run && npx tsc --noEmit && npm run build`.

```bash
git add -A && git commit -m "feat: full technology fingerprint engine with versions and tracking ids

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 28: Site-type verdict + stack UI (popup + report)

**Files:**
- Modify: `src/types.ts`, `src/analyze/profile.ts`, `src/popup/popup.tsx`, `src/popup/popup.css`, `src/report/report.tsx`, `src/report/report.css`, `src/i18n/ar.ts`, `src/i18n/en.ts`
- Create: `src/analyze/siteType.ts`
- Test: `tests/analyze/siteType.test.ts`

**Interfaces:**
- `StoreProfile` gains `siteType: 'store' | 'website' | 'unknown'`.
- Produces: `detectSiteType(s: PageSignals, platform: Platform): StoreProfile['siteType']` — `store` when platform is one of salla/shopify/zid/woocommerce/magento/opencart/bigcommerce/prestashop-like commerce platforms or `custom`; otherwise `store` if ≥2 commerce signals (cart/checkout anchor, Product JSON-LD, add-to-cart marker in tagNames/inline, price pattern in bodyText, currency detected), `website` if the page parsed but shows none, `unknown` only when the page yielded no usable signals at all (no title and no anchors).

- [ ] **Step 1: Failing tests** — `tests/analyze/siteType.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { detectSiteType } from '../../src/analyze/siteType';
import { makeSignals } from '../helpers/signals';

describe('detectSiteType', () => {
  it('a known commerce platform is always a store', () => {
    expect(detectSiteType(makeSignals(), 'salla')).toBe('store');
    expect(detectSiteType(makeSignals(), 'shopify')).toBe('store');
  });
  it('two or more commerce signals make an unknown platform a store', () => {
    const s = makeSignals({
      title: 'متجر',
      anchors: [{ href: '/cart', text: 'السلة' }],
      jsonLd: [{ '@type': 'Product', name: 'x' }],
    });
    expect(detectSiteType(s, 'unknown')).toBe('store');
  });
  it('a content site with no commerce signals is a website', () => {
    const s = makeSignals({ title: 'مدونة', anchors: [{ href: '/about', text: 'من نحن' }] });
    expect(detectSiteType(s, 'wordpress')).toBe('website');
  });
  it('a page with no usable signals is unknown', () => {
    expect(detectSiteType(makeSignals(), 'unknown')).toBe('unknown');
  });
  it('one weak signal alone is not enough', () => {
    const s = makeSignals({ title: 'x', anchors: [{ href: '/cart', text: 'cart' }] });
    expect(detectSiteType(s, 'wordpress')).toBe('website');
  });
});
```

- [ ] **Step 2–3: implement `src/analyze/siteType.ts`** and call it in `buildProfile` (`siteType: detectSiteType(s, detection.platform)`), with `COMMERCE_PLATFORMS: Platform[] = ['salla','shopify','zid','woocommerce','magento','opencart','bigcommerce','custom']`.

- [ ] **Step 4: i18n keys** (both dictionaries): `siteType_store` (متجر إلكتروني/Online store), `siteType_website` (موقع ويب — ليس متجرًا/Website — not a store), `siteType_unknown` (غير محدد/Undetermined), `notStoreHint` (هذه الصفحة ليست متجرًا، لذلك أقسام المتجر فارغة — التقنيات وتقييم السيو تعمل كما هي/This page is not a store, so store sections are empty — the tech stack and SEO audit still apply), `stack` (حزمة التقنيات/Technology stack), `version` (الإصدار/Version), `trackingIds` (معرفات التتبع/Tracking IDs), `noStoreData` (لا توجد بيانات متجر لهذه الصفحة/No store data for this page), `techCount` (تقنية مكتشفة/technologies detected), plus a `techcat_*` key for each of the 26 categories (Arabic + English labels, e.g. `techcat_platform` منصة/Platform, `techcat_ui-framework` واجهة أمامية/UI framework, `techcat_bnpl` الدفع الآجل/BNPL, `techcat_error-tracking` تتبع الأخطاء/Error tracking, `techcat_consent` الموافقة والكوكيز/Consent, …).

- [ ] **Step 5: Popup changes**
  - Banner: platform line shows the platform name when known, else `t('siteType_website')`/`t('siteType_unknown')`; hide the confidence dot+percent entirely when `confidence === 0`; second line shows store name when present else the hostname.
  - Overview tab: when `siteType !== 'store'`, render `t('notStoreHint')` as a muted hint card above the score; always show a technologies count chip (`${tech.length} ${t('techCount')}`).
  - المتجر tab: when `siteType !== 'store'` or no store fields exist, show `t('noStoreData')` instead of an empty list.
  - التقنيات tab: group by category using `techcat_*` labels; each row shows the name, version chip when present, and tracking ids as small mono chips; empty state keeps `noTech`.

- [ ] **Step 6: Report changes** — replace the single-line tech list in the profile card with a **حزمة التقنيات** card: grouped by category, each row `name · version · evidence`, ids rendered as chips; include the count in the section title. Keep tokens-only styling.

- [ ] **Step 7: Verify + commit** — `npx vitest run && npx tsc --noEmit && npm run build`.

```bash
git add -A && git commit -m "feat: site-type verdict and full stack UI in popup and report

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 30: Site inventory & content insights

**Files:**
- Modify: `src/crawl.ts`, `src/types.ts`, `src/content.ts`, `src/score/site.ts`, `src/background.ts`, `src/report/report.tsx`, `src/report/report.css`, `src/popup/popup.tsx`, `src/i18n/ar.ts`, `src/i18n/en.ts`, `tests/helpers/signals.ts`
- Test: `tests/crawl-inventory.test.ts` (new), `tests/score/site.test.ts` (extend)

**Why:** the site scan samples ~12 pages; merchants also want the whole-site picture. The sitemap already lists every URL — classify it all without fetching, and surface insights from data we already collect (`PageScan.textLength` is currently unused).

**Interfaces:**

```ts
export interface SiteInventory {
  totalUrls: number;
  byType: Partial<Record<PageType, number>>;
  sitemapCount: number;      // sitemap files parsed (1 + index children)
  newestLastmod?: string;    // raw lastmod of the most recent entry
  truncated: boolean;        // hit the 2000-loc or 3-child cap
}
```

- `PageSignals` gains `siteInventory: SiteInventory | null` (default null in collectSignals + makeSignals).
- `SiteReport` gains `inventory?: SiteInventory` and `avgTextByType: Partial<Record<PageType, number>>` (mean `textLength` of ok pages per type, rounded).
- Produces: `parseSitemapInventory(xml: string, fetchChild: (url: string) => Promise<string>, maxChildren = 3, maxLocs = 2000): Promise<SiteInventory>` in `src/crawl.ts` — if the XML is a `<sitemapindex>`, fetch up to `maxChildren` child sitemaps via the injected fetcher (failures skipped, counted parsed only when fetched); collect `<loc>` (+ sibling `<lastmod>` when present); classify each loc with `classifyUrl(loc, '')`; stop at `maxLocs` and set `truncated`.
- `buildSiteReport(pages, inventory?)` second optional param, passed through and used for `avgTextByType`.

- [ ] **Step 1: Failing tests** — `tests/crawl-inventory.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { parseSitemapInventory } from '../src/crawl';

const urlset = (locs: string[], lastmods: (string | null)[] = []) =>
  `<?xml version="1.0"?><urlset>` + locs.map((l, i) =>
    `<url><loc>${l}</loc>${lastmods[i] ? `<lastmod>${lastmods[i]}</lastmod>` : ''}</url>`).join('') + `</urlset>`;

describe('parseSitemapInventory', () => {
  it('counts and classifies urls from a plain urlset with newest lastmod', async () => {
    const xml = urlset(
      ['https://x.sa/products/a', 'https://x.sa/products/b', 'https://x.sa/category/c', 'https://x.sa/blog/p', 'https://x.sa/random'],
      ['2026-01-01', '2026-06-15', null, '2025-12-01', null]);
    const inv = await parseSitemapInventory(xml, async () => { throw new Error('no children expected'); });
    expect(inv.totalUrls).toBe(5);
    expect(inv.byType.product).toBe(2);
    expect(inv.byType.category).toBe(1);
    expect(inv.byType.blog).toBe(1);
    expect(inv.byType.other).toBe(1);
    expect(inv.newestLastmod).toBe('2026-06-15');
    expect(inv.sitemapCount).toBe(1);
    expect(inv.truncated).toBe(false);
  });
  it('follows sitemap-index children up to the cap, skipping failed ones', async () => {
    const index = `<?xml version="1.0"?><sitemapindex>
      <sitemap><loc>https://x.sa/s1.xml</loc></sitemap>
      <sitemap><loc>https://x.sa/s2.xml</loc></sitemap>
      <sitemap><loc>https://x.sa/s3.xml</loc></sitemap>
      <sitemap><loc>https://x.sa/s4.xml</loc></sitemap></sitemapindex>`;
    const children: Record<string, string> = {
      'https://x.sa/s1.xml': urlset(['https://x.sa/products/1', 'https://x.sa/products/2']),
      'https://x.sa/s3.xml': urlset(['https://x.sa/blog/1']),
    };
    const inv = await parseSitemapInventory(index, async url => {
      if (children[url]) return children[url];
      throw new Error('404');
    });
    expect(inv.totalUrls).toBe(3);          // s4 never fetched (cap 3), s2 failed
    expect(inv.byType.product).toBe(2);
    expect(inv.sitemapCount).toBe(2);       // s1 + s3 parsed
    expect(inv.truncated).toBe(true);       // index had more children than the cap
  });
  it('caps total locs and flags truncation', async () => {
    const many = urlset(Array.from({ length: 60 }, (_, i) => `https://x.sa/products/${i}`));
    const inv = await parseSitemapInventory(many, async () => '', 3, 50);
    expect(inv.totalUrls).toBe(50);
    expect(inv.truncated).toBe(true);
  });
});
```

Extend `tests/score/site.test.ts`: `buildSiteReport(pages, inv)` carries `inventory` through, and `avgTextByType.product` equals the rounded mean of the product pages' `textLength` (add a case with two product pages of textLength 800/1000 → 900); without inventory the field is absent but `avgTextByType` still computed.

- [ ] **Step 2: Implement `parseSitemapInventory`** in `src/crawl.ts`:

```ts
import type { PageType, SiteInventory } from './types';

export async function parseSitemapInventory(
  xml: string,
  fetchChild: (url: string) => Promise<string>,
  maxChildren = 3,
  maxLocs = 2000,
): Promise<SiteInventory> {
  const byType: Partial<Record<PageType, number>> = {};
  let totalUrls = 0;
  let newestLastmod: string | undefined;
  let truncated = false;
  let sitemapCount = 0;

  const parseUrlset = (body: string) => {
    sitemapCount++;
    for (const m of body.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
      if (totalUrls >= maxLocs) { truncated = true; return; }
      const loc = m[1].match(/<loc>\s*([^<\s]+)\s*<\/loc>/)?.[1];
      if (!loc) continue;
      totalUrls++;
      const type = classifyUrl(loc, '');
      byType[type] = (byType[type] ?? 0) + 1;
      const lastmod = m[1].match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/)?.[1];
      if (lastmod && (!newestLastmod || lastmod > newestLastmod)) newestLastmod = lastmod;
    }
  };

  if (/<sitemapindex[\s>]/i.test(xml)) {
    const childLocs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1]);
    if (childLocs.length > maxChildren) truncated = true;
    for (const child of childLocs.slice(0, maxChildren)) {
      try { parseUrlset(await fetchChild(child)); } catch { /* child failed — skip */ }
      if (totalUrls >= maxLocs) break;
    }
  } else {
    parseUrlset(xml);
  }

  return { totalUrls, byType, sitemapCount, newestLastmod, truncated };
}
```

- [ ] **Step 3: Wire content.ts** — after the crawl block (reuse the existing `pageFetch`):

```ts
    try {
      if (signals.fetched.sitemapBody) {
        signals.siteInventory = await parseSitemapInventory(signals.fetched.sitemapBody, pageFetch);
      }
    } catch { signals.warnings.push('sitemap inventory failed'); }
```

(`pageFetch` is declared inside the crawl `try` block — hoist it above both blocks so both can use it.)

- [ ] **Step 4: site.ts** — `buildSiteReport(pages: PageScan[], inventory?: SiteInventory | null)`: add `inventory: inventory ?? undefined` and

```ts
  const avgTextByType: SiteReport['avgTextByType'] = {};
  for (const t of Object.keys(byType) as PageType[]) {
    const list = okPages.filter(p => p.pageType === t);
    if (list.length) avgTextByType[t] = Math.round(list.reduce((a, p) => a + p.textLength, 0) / list.length);
  }
```

Background passes `buildSiteReport(signals.pages, signals.siteInventory)`.

- [ ] **Step 5: UI + i18n.** Report site-scan section gains an inventory row of stat cards when present: `siteSize` (حجم الموقع من خريطة الموقع/Site size from sitemap) = totalUrls (+ «+» suffix when truncated), `invProducts` (منتجات/Products), `invCategories` (تصنيفات/Categories), `invBlog` (مقالات/Blog posts), `contentFreshness` (آخر تحديث للمحتوى/Latest content update) = newestLastmod. Insight callout `weakDescriptions` (متوسط نص صفحات المنتجات منخفض — أضف أوصافًا أغنى/Product pages average very little text — add richer descriptions) when `avgTextByType.product < 300`. Popup Overview: when inventory exists add a chip `~{totalUrls} {t('siteSizePages')}` (`siteSizePages`: صفحة في الموقع/pages on site). All keys in BOTH dictionaries.

- [ ] **Step 6: Verify + commit** — `npx vitest run && npx tsc --noEmit && npm run build`.

```bash
git add -A && git commit -m "feat: sitemap inventory and content insights

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 31: Tech brand icons

**Files:**
- Create: `scripts/fetch-tech-icons.mjs`, `src/assets/tech/*.svg` (fetched), `src/assets/tech/index.ts` (generated), `src/ui/TechIcon.tsx`
- Modify: `build.mjs` (copy `src/assets/tech` → `dist/assets/tech`), `src/popup/popup.tsx`, `src/report/report.tsx`, popup/report css, `LICENSES.md` (note the added Simple Icons assets)
- Test: `tests/ui/techicon.test.tsx`

**Interfaces:**
- Produces: `<TechIcon name={string} category={TechCategory} size={number} />` — renders `<img src>` when `TECH_ICONS[name]` exists, else a letter-badge `<span>` (first letter of the name, background = category tint, radius 6). `TECH_ICONS: Record<string, string>` generated in `src/assets/tech/index.ts` mapping tech rule names to `/assets/tech/<slug>.svg` paths.

- [ ] **Step 1: Write `scripts/fetch-tech-icons.mjs`** — a dev-time script (network required; NOT part of `npm run build`):

```js
// Maps TECH_RULES names -> simple-icons slugs (+brand hex). Missing/404 slugs are skipped;
// TechIcon falls back to a letter badge for them.
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';

const ICONS = {
  'Shopify': ['shopify', '95BF47'], 'WordPress': ['wordpress', '21759B'],
  'WooCommerce': ['woocommerce', '96588A'], 'Wix': ['wix', '0C6EFC'],
  'Squarespace': ['squarespace', '000000'], 'Webflow': ['webflow', '146EF5'],
  'BigCommerce': ['bigcommerce', '121118'], 'Drupal': ['drupal', '0678BE'],
  'Ghost': ['ghost', '15171A'], 'PrestaShop': ['prestashop', 'DF0067'],
  'Odoo': ['odoo', '714B67'],
  'Next.js': ['nextdotjs', '000000'], 'Nuxt': ['nuxt', '00DC82'],
  'React': ['react', '61DAFB'], 'Vue.js': ['vuedotjs', '4FC08D'],
  'Angular': ['angular', '0F0F11'], 'AngularJS': ['angularjs', 'E23237'],
  'Svelte': ['svelte', 'FF3E00'], 'Alpine.js': ['alpinedotjs', '8BC0D0'],
  'jQuery': ['jquery', '0769AD'], 'Lodash': ['lodash', '3492FF'],
  'Axios': ['axios', '5A29E4'], 'Swiper': ['swiper', '6332F6'],
  'GSAP': ['gsap', '93CF2B'], 'Three.js': ['threedotjs', '000000'],
  'Chart.js': ['chartdotjs', 'FF6384'], 'Bootstrap': ['bootstrap', '7952B3'],
  'Tailwind CSS': ['tailwindcss', '06B6D4'], 'Font Awesome': ['fontawesome', '528DD7'],
  'Google Fonts': ['googlefonts', '4285F4'], 'Laravel': ['laravel', 'FF2D20'],
  'PHP': ['php', '777BB4'], 'Cloudflare': ['cloudflare', 'F38020'],
  'Vercel': ['vercel', '000000'], 'Netlify': ['netlify', '00C7B7'],
  'Nginx': ['nginx', '009639'], 'Apache': ['apache', 'D22128'],
  'jsDelivr': ['jsdelivr', 'E84D3D'], 'cdnjs': ['cdnjs', 'E15A96'],
  'Google Tag Manager': ['googletagmanager', '246FDB'],
  'Google Analytics 4': ['googleanalytics', 'E37400'],
  'Meta Pixel': ['meta', '0467DF'], 'TikTok Pixel': ['tiktok', '000000'],
  'Snap Pixel': ['snapchat', 'FFFC00'], 'Twitter Pixel': ['x', '000000'],
  'Hotjar': ['hotjar', 'FF3C00'], 'Microsoft Clarity': ['clarity', '0078D4'],
  'Mixpanel': ['mixpanel', '7856FF'], 'Amplitude': ['amplitude', '146EF5'],
  'Segment': ['segment', '52BD94'], 'Intercom': ['intercom', '6AFDEF'],
  'Zendesk': ['zendesk', '03363D'], 'Crisp': ['crisp', '1972F5'],
  'HubSpot': ['hubspot', 'FF7A59'], 'Stripe': ['stripe', '635BFF'],
  'PayPal': ['paypal', '003087'], 'Klaviyo': ['klaviyo', '0A0A0A'],
  'Mailchimp': ['mailchimp', 'FFE01B'], 'OneSignal': ['onesignal', 'E54B4D'],
  'Trustpilot': ['trustpilot', '00B67A'], 'Yotpo': ['yotpo', '0042E4'],
  'Algolia': ['algolia', '003DFF'], 'Optimizely': ['optimizely', '0037FF'],
  'Sentry': ['sentry', '362D59'], 'Cookiebot': ['cookiebot', '1372CE'],
  'OneTrust': ['onetrust', '6CC04A'], 'YouTube': ['youtube', 'FF0000'],
  'Vimeo': ['vimeo', '1AB7EA'], 'Cloudinary': ['cloudinary', '3448C5'],
  'Google Maps': ['googlemaps', '4285F4'], 'Mapbox': ['mapbox', '000000'],
  'Leaflet': ['leaflet', '199900'], 'reCAPTCHA': ['googlerecaptcha', '4285F4'],
};

mkdirSync('src/assets/tech', { recursive: true });
const map = {};
for (const [name, [slug, hex]] of Object.entries(ICONS)) {
  try {
    execSync(`curl -fsSL -o "src/assets/tech/${slug}.svg" "https://cdn.simpleicons.org/${slug}/${hex}"`, { stdio: 'pipe' });
    map[name] = `/assets/tech/${slug}.svg`;
    console.log(`ok   ${name}`);
  } catch { console.log(`skip ${name} (no icon)`); }
}
writeFileSync('src/assets/tech/index.ts',
  `// GENERATED by scripts/fetch-tech-icons.mjs — do not edit by hand.\n` +
  `export const TECH_ICONS: Record<string, string> = ${JSON.stringify(map, null, 2)};\n`);
console.log(`generated map with ${Object.keys(map).length} icons`);
```

Run it once (`node scripts/fetch-tech-icons.mjs`), verify every downloaded file starts with `<svg` (delete + remove from map any that don't — regenerate by re-running), and commit the SVGs + generated index.

- [ ] **Step 2: `src/ui/TechIcon.tsx`** (+ failing test first in `tests/ui/techicon.test.tsx`: known name renders an `img` with the mapped src; unknown name renders a letter badge span with the first letter and a `data-category` attribute):

```tsx
import type { TechCategory } from '../types';
import { TECH_ICONS } from '../assets/tech';

const CATEGORY_TINTS: Partial<Record<TechCategory, string>> = {
  platform: '#F1F8F9', framework: '#EDF8FB', 'ui-framework': '#EDF8FB',
  'js-library': '#F1FFFB', analytics: '#FDF2EC', pixel: '#FFEBF0',
  payment: '#F1FFFB', bnpl: '#F1FFFB', chat: '#FFFBEA', security: '#F1F8F9',
};

export function TechIcon({ name, category, size }: { name: string; category: TechCategory; size: number }) {
  const src = TECH_ICONS[name];
  if (src) return <img src={src} width={size} height={size} alt="" style={{ borderRadius: 4 }} />;
  return (
    <span class="tech-letter" data-category={category}
      style={{ width: size, height: size, background: CATEGORY_TINTS[category] ?? 'var(--c-surface-alt)' }}>
      {name.charAt(0)}
    </span>
  );
}
```

`.tech-letter` css (both popup + report): inline-flex, centered, radius 4, 11px/700 color `--c-primary`.

- [ ] **Step 3: Wire** — popup التقنيات rows and report stack rows render `<TechIcon name={item.name} category={item.category} size={18} />` before the name. `build.mjs`: `cpSync('src/assets/tech', 'dist/assets/tech', { recursive: true })` guarded with existsSync. LICENSES.md: extend the Simple Icons note to cover `src/assets/tech/`.

- [ ] **Step 4: Verify + commit** — `npx vitest run && npx tsc --noEmit && npm run build`; confirm `dist/assets/tech/*.svg`.

```bash
git add -A && git commit -m "feat: brand icons for the tech stack with letter-badge fallback

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 32: Merchant-first report redesign

**Files:**
- Modify: `src/report/report.tsx`, `src/report/report.css`, `src/i18n/ar.ts`, `src/i18n/en.ts`
- Test: `tests/report/actionPlan.test.ts` (new — pure helper)

**Interfaces:**
- Produces in report.tsx a pure exported helper `buildActionPlan(scores: ScoreReport): Check[]` — all checks with status fail|warn across all groups, sorted fails-before-warns then by weight desc then id; used by the new section and unit-tested. Also `verdictKey(overall: number): 'verdict_excellent' | 'verdict_good' | 'verdict_needswork' | 'verdict_poor'` (bands ≥90/70/50/else).

**Layout contract (Salla tokens only, RTL logical properties):**
1. **Hero band**: full-width `--c-primary` background, white text; PlatformIcon 40 on a white radius-8 chip; line 1: store name (or hostname) 22/700; line 2: platform label + site-type label 13px mint (`--c-secondary`); start side: ScoreBadge 110 on a white radius-`--r-card` chip; under it `analyzedPage` URL + localized `analyzedAt` 11px mint; actions (lang/print/copy) as ghost-white pills inside the hero end side.
2. **Executive summary card**: verdict sentence = `t(verdictKey(overall))` interpolated — add keys with `{score}`/`{fixes}` placeholders replaced via `.replace()`:
   - `verdict_excellent` (ar: 'نتيجة ممتازة {score}/100 — متجرك جاهز للمنافسة في البحث، تبقّى {fixes} تحسينات اختيارية.', en: 'Excellent — {score}/100. You are search-ready; {fixes} optional improvements remain.')
   - `verdict_good` (ar: 'نتيجة جيدة {score}/100 — {fixes} إصلاحات سترفع ظهورك في البحث والذكاء الاصطناعي.', en: 'Good — {score}/100. {fixes} fixes will lift your search and AI visibility.')
   - `verdict_needswork` (ar: 'النتيجة {score}/100 — تحتاج عملًا: ابدأ بقائمة الإصلاحات بالأسفل، الأثر الأكبر أولًا.', en: '{score}/100 — needs work: start the fix list below, biggest impact first.')
   - `verdict_poor` (ar: 'النتيجة {score}/100 — الوضع الحالي يضعف ظهورك كثيرًا، خطة الإصلاح بالأسفل مرتبة بالأولوية.', en: '{score}/100 — your visibility is badly limited today; the plan below is ordered by priority.')
   Quick-stat chips row (only chips whose data exists): pages scanned, site size (~N), product-schema coverage %, tech count.
3. **خطة الإصلاح section** (`actionPlan` ar: 'خطة الإصلاح' en: 'Action plan', sub `actionPlanSub` ar: 'مرتبة حسب الأثر — ابدأ من الأعلى' en: 'Ordered by impact — start at the top'): numbered list from `buildActionPlan`; each row: number (16/700 `--c-primary`), status dot (danger/warning), check title via `checkTitle`, group chip (`group_*` key, `--c-surface-alt` pill), and the **fix advice paragraph visible** (`c.fix?.[lang]`, 13px `--c-fg-muted`) — no click needed. Empty plan → `noFixes` (ar: 'لا توجد إصلاحات مطلوبة 🎉', en: 'Nothing to fix 🎉').
4. Existing sections re-ordered: score dashboard → site scan → **stack card (now with TechIcons)** → profile card → design capture.
5. Check tables wrapped in `<details class="all-checks">` with summary `allChecks` (ar: 'كل الفحوصات (للمدقّقين)', en: 'All checks (for auditors)') — closed by default; remove the old always-open tables.
6. Print CSS: hero prints with color (`print-color-adjust: exact`), `details` forced open in print, actions hidden (existing rule).
7. Old top-level `<header>` (h1 + actions) is replaced by the hero — keep the same handlers.

- [ ] **Step 1: Failing test** — `tests/report/actionPlan.test.ts`: build a ScoreReport via `runChecks` with synthetic defs (reuse the pattern from tests/score/engine.test.ts) → `buildActionPlan` returns fails before warns, weight-desc within each, excludes pass/na; `verdictKey` band edges (90→excellent, 89→good, 70→good, 69→needswork, 50→needswork, 49→poor).
- [ ] **Step 2: Implement** the helpers in report.tsx (export them), the hero/summary/plan sections, re-ordering, details-wrapping, i18n keys in BOTH dictionaries (`heroActions` not needed — reuse existing keys; new keys listed above plus `quickStats` ar 'نظرة سريعة' en 'At a glance').
- [ ] **Step 3: Verify + commit** — `npx vitest run && npx tsc --noEmit && npm run build`.

```bash
git add -A && git commit -m "feat: merchant-first report — hero, verdict, visible action plan

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 29: v1.2 verification

- [ ] Gates: `npx vitest run && npx tsc --noEmit && npm run build`.
- [ ] README: add the stack-detection + site-type bullets and smoke items (Google Maps → «موقع ويب» with a populated stack; a Salla store → platform + stack + GA4/Meta ids where present).
- [ ] Commit; controller then dispatches the whole-delta review and fix wave.

---

### Task 19: Final build + manual smoke test

**Files:**
- Create: `README.md`
- Modify: none expected (fix whatever smoke finds)

- [ ] **Step 1: Full verification**

Run: `npm run build && npx vitest run && npx tsc --noEmit`
Expected: all green. `dist/` contains `manifest.json`, `background.js`, `content.js` (IIFE), `probe.js` (IIFE), `src/popup/popup.html`, `src/report/report.html`, assets.

- [ ] **Step 2: Write `README.md`**

```markdown
# Store Checker — فاحص المتاجر

Chrome extension that detects any store's platform (deep: Salla, Shopify, Zid),
profiles its theme/colors/languages/currencies, and scores SEO + AI-search
readiness with bilingual fix advice. Fully client-side.

## Develop
- `npm install`
- `npm run build` → `dist/`
- `npm test`

## Load in Chrome
1. `npm run build`
2. chrome://extensions → Developer mode → Load unpacked → select `dist/`
3. Open any store page, click the Store Checker icon.
```

- [ ] **Step 3: Manual smoke checklist** (requires a human or browser automation; record results in the final report)

1. Load `dist/` unpacked in Chrome.
2. Visit `https://laverne.com` → popup shows **Salla**, store name لافيرن, theme colors black/white, AR+EN+ES languages, SAR default currency, a score, top gaps.
3. Visit a Shopify store (e.g. `https://allbirds.com`) → popup shows **Shopify** with theme info.
4. Visit a Zid store → popup shows **Zid**.
5. Visit `https://wordpress.org` → detects WordPress.
6. Visit a plain non-store page → "unknown" + generic SEO/GEO score still renders.
7. Open Full Report → all sections render; language toggle flips AR/RTL ↔ EN/LTR everywhere; print preview looks sane; Copy JSON works.
8. Design capture: on the Salla store, "Copy Claude Code prompt" produces the install plan (theme id + version, no `:root` block); on the Shopify store it produces the theme-raed handoff prompt with the `:root` block, literal values, and section table; Download JSON saves `design-profile.json`.
9. Try on `chrome://extensions` → friendly restricted message, no errors.
10. Check the service worker console and page console for errors — must be none thrown by the extension.
11. Run `npm install` once and confirm `package-lock.json` version syncs with package.json 0.1.0 (Task 1 review note).

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "docs: README and release smoke checklist

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```
