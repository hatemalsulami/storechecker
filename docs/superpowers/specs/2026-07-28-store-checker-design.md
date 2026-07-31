# Store Checker — Chrome Extension Design

**Date:** 2026-07-28
**Status:** Approved
**Audience:** Salla team (internal inspection) + merchants/developers anywhere (public analyzer)

## 1. Overview

Store Checker is a Manifest V3 Chrome extension that analyzes any website — with deep support for e-commerce storefronts — and answers two questions:

1. **What is this store built with, and how is it configured?** Platform (Salla, Shopify, Zid, WordPress/WooCommerce, Webflow, Wix, and others), theme, brand colors, supported languages, currencies, detected apps/scripts.
2. **How healthy is it for search — classic and AI?** A 0–100 score across four groups (On-page SEO, Technical SEO, Structured Data, GEO/AI-search readiness) with a concrete, platform-aware gap list telling the merchant exactly what to fix.

**Constraints (decided):**
- Fully client-side. No backend, no accounts, no data leaves the browser.
- Bilingual UI: Arabic-first (RTL) with English toggle.
- Deep inspection for **Salla, Shopify, Zid**; detection + basic info for other platforms.
- UX: compact popup verdict + full report in an extension tab.
- Permissions: `activeTab`, `scripting`, `storage` only. No broad host permissions.

## 2. Architecture

```
User clicks extension icon
  → Popup opens, asks Background service worker to analyze current tab
    → Background injects two scripts via chrome.scripting:
        1. Content script (ISOLATED world) — DOM + network analysis
        2. Page probe (MAIN world) — reads platform globals
    → Results merged into one StoreProfile object
    → Scoring engine (pure TS) produces ScoreReport
    → AnalysisResult = { profile, scores } stored in chrome.storage.session
      keyed by tabId
  → Popup renders verdict from stored result
  → "Full report" button opens report.html (extension tab) which reads
    the same stored result
```

### Why a MAIN-world probe
Content scripts run in an isolated world and cannot see page globals like `window.Salla` or `window.Shopify`. A small probe script is injected with `world: "MAIN"`, gathers platform config, and hands it back (via `CustomEvent` on `document` / `window.postMessage`). The probe is defensive: every property access wrapped, missing globals return `null`, never throws into the page.

### Components

| Component | World | Responsibility |
|---|---|---|
| `background.ts` | Service worker | Orchestrates injection, merges results, stores AnalysisResult, opens report tab |
| `content.ts` | Isolated | DOM analysis, same-origin fetches (`/robots.txt`, `/sitemap.xml`, `/llms.txt`), color extraction, listens for probe results |
| `probe.ts` | MAIN | Reads `Salla.config.all()`, `window.Shopify` + `ShopifyAnalytics.meta`, Zid globals; posts back |
| `detect/` | Pure TS | Platform detectors (deep ×3, basic ×~10), each returns `{platform, confidence, evidence[]}` |
| `analyze/` | Pure TS | Theme/colors, languages, currencies, third-party tech normalizers → `StoreProfile` |
| `score/` | Pure TS | Rule-based checks in 4 groups → `ScoreReport` |
| `popup/` | Preact UI | Verdict card |
| `report/` | Preact UI | Full audit page, export |
| `i18n/` | Pure TS | AR/EN dictionaries, `dir` switching, persisted preference |

## 3. Data model (core types)

```ts
type Platform = 'salla' | 'shopify' | 'zid' | 'woocommerce' | 'wordpress'
  | 'webflow' | 'wix' | 'squarespace' | 'magento' | 'opencart'
  | 'bigcommerce' | 'custom' | 'unknown';

interface Detection {
  platform: Platform;
  confidence: number;          // 0..1
  evidence: Evidence[];        // human-readable, shown in report
}

interface StoreProfile {
  detection: Detection;
  store: { name?: string; id?: string | number; url: string; country?: string;
           description?: string; social?: Record<string, string>;
           contacts?: Record<string, string>; apps?: { ios?: string; android?: string } };
  theme?: { name?: string; id?: string; version?: string; source?: string; isRtl?: boolean };
  colors: { primary?: string; text?: string; palette: string[]; isDark?: boolean };
  languages: { code: string; name?: string; isRtl?: boolean }[];
  currencies: { code: string; symbol?: string; isDefault?: boolean }[];
  tech: { name: string; category: 'analytics' | 'pixel' | 'chat' | 'payment' | 'cdn' | 'other' }[];
  platformExtras?: Record<string, unknown>;   // e.g. Salla features[], Shopify theme_store_id
}

interface Check {
  id: string;                       // e.g. 'seo.title.length'
  group: 'onpage' | 'technical' | 'structured' | 'geo';
  status: 'pass' | 'warn' | 'fail' | 'na';
  weight: number;                   // contribution to group score
  evidence?: string;                // what we saw
  fix?: { ar: string; en: string }; // platform-aware advice
}

interface ScoreReport {
  overall: number;                                  // 0..100
  groups: Record<Check['group'], { score: number; checks: Check[] }>;
  topGaps: Check[];                                 // worst 3 by weight×severity
}

interface AnalysisResult {
  profile: StoreProfile;
  scores: ScoreReport;
  analyzedAt: string;   // ISO
  pageUrl: string;
}
```

## 4. Detection engine

### Deep detectors (config-object based)

**Salla** — probe reads `window.Salla?.config?.all?.()`. Extracts: store (name, id, url, country, description, contacts, social, app links), theme (name, twilight version, colors `{primary, text, is_dark}`, is_rtl), `languages` map, `currencies` map, `store.features[]`, page context. Fallback fingerprints when probe fails: `cdn.salla.sa` / `cdn.assets.salla.network` assets, `salla-*` custom elements, Twilight markers.

**Shopify** — probe reads `window.Shopify` (`shop`, `theme {name, id, theme_store_id, role}`, `currency {active, rate}`, `locale`, `country`) and `ShopifyAnalytics.meta` (page type, currency). `theme_store_id` mapped to official theme names via a small bundled lookup table (top ~100 theme store entries; unknown ids show the raw name). Fallbacks: `cdn.shopify.com` assets, `X-ShopId` markers, `/cdn/shop/` paths.

**Zid** — probe reads Zid page globals (store id/config where exposed). Fallbacks: `zid.store` / Zid CDN asset domains, Zid widget markers, `api.zid.sa` references. Because Zid exposes less than Salla/Shopify, its "deep" profile is config-when-available plus enriched DOM extraction; the report labels missing fields honestly rather than guessing.

### Basic detectors
Fingerprint-only (meta generator tag, asset domains, DOM markers, path conventions): WordPress (+WooCommerce upgrade if cart/product markers), Webflow (`data-wf-site`), Wix, Squarespace, Magento, OpenCart, BigCommerce. Anything with e-commerce signals but no platform match → `custom`; otherwise `unknown`.

### Resolution
All detectors run; highest confidence wins; ties broken by deep-platform priority. The report always shows the evidence list so users can verify the verdict.

### Third-party tech sniffing
Script src / global heuristics for: GA4, GTM, Meta Pixel, TikTok Pixel, Snap Pixel, common chat widgets (WhatsApp, Intercom, Zendesk, Tidio), payment hints (Apple Pay markers, Tabby/Tamara snippets). Category-tagged list in the profile; not scored.

## 5. Analyzers

- **Colors:** platform config first (e.g. Salla `theme.color`). Otherwise: CSS custom properties on `:root`, computed styles of header/buttons/links, deduped to a palette of up to 6 with a primary guess. Dark-mode flag from config or background luminance.
- **Languages:** platform config first; else `<html lang>`, `hreflang` alternates, `dir` attribute for RTL.
- **Currencies:** platform config first; else JSON-LD `offers.priceCurrency`, `itemprop=priceCurrency`, visible currency symbols as low-confidence fallback.

## 6. Scoring engine

Pure, deterministic TS module: `score(profile, dom, fetched) → ScoreReport`. Each group scores `100 × Σ(passed weights) / Σ(applicable weights)`; `na` checks excluded. Overall = mean of applicable groups. Grade bands: 90+ excellent / 70–89 good / 50–69 needs work / <50 poor.

### Check groups (v1 checklist)

**On-page SEO** — title exists & 15–60 chars; meta description exists & 50–160 chars; exactly one H1; no skipped heading levels (e.g. H2 → H4); ≥80% images with alt (warn 50–80%, fail <50%); `<html lang>` set.

**Technical SEO** — HTTPS; robots.txt exists & doesn't block all; sitemap referenced/reachable (`/sitemap.xml` or robots reference); canonical present & self-consistent; hreflang pairs for multilingual stores; OG tags (title, image, description); Twitter card; favicon; viewport meta.

**Structured data** — any valid JSON-LD parses; Organization/Store schema; Product schema on product pages (with offers + price) — page-type aware via platform page context when available, else URL heuristics; BreadcrumbList; FAQPage where FAQ content exists.

**GEO (AI-search readiness)** — robots.txt does not block GPTBot / PerplexityBot / ClaudeBot / Google-Extended (pass = allowed, or unmentioned and not blocked by the wildcard group); `llms.txt` present (warn-level; it's emerging); FAQ page discoverable in nav/footer; policy pages (return/shipping/about) discoverable; content answerability heuristic (descriptive paragraphs near top of page, not image-only); store description present in metadata.

### Fix advice
Every non-pass check carries bilingual advice, resolved per platform, e.g. `seo.meta.description` on Salla → “أضف وصف المتجر من لوحة سلة: الإعدادات ← بيانات المتجر الأساسية” vs Shopify → "Online Store → Preferences → meta description". Generic advice for other platforms. Advice strings live beside check definitions in `score/checks/*.ts`.

## 7. UI

### Popup (~380px, Preact)
Platform badge + confidence dot, store name, theme name + color swatches, overall score gauge with grade color, top 3 gaps (one line each), **Full report** button, AR/EN toggle (persisted in `chrome.storage.local`). States: loading (skeleton), non-analyzable page (chrome://, Web Store → friendly message), no platform detected (still shows SEO/GEO score), error (retry button).

### Report tab (extension page, Preact)
Sections: (1) Store profile card — platform, evidence, store info, theme, colors, languages, currencies, tech list; (2) Score dashboard — overall + 4 group gauges; (3) Per-group check tables — status icon, check name, evidence, expandable fix advice; (4) Export — print-to-PDF via print stylesheet, copy-JSON button. Full RTL/LTR switching with the language toggle. Visual style: clean, professional, Salla-teal accents but platform-neutral tone (it must feel like a fair auditor, not an ad).

## 8. i18n

Lightweight dictionary module (`t(key)`) with `ar.ts` / `en.ts`, AR default. `document.dir` switches with language. Fix advice uses the per-check `{ar, en}` pairs. No chrome.i18n (it can't switch at runtime).

## 9. Error handling

- Probe wrapped in try/catch per platform; failure → detector falls back to DOM fingerprints.
- Each analyzer isolated; one failure logs to the result's `warnings[]` and the report renders what it has.
- Same-origin fetches (robots/sitemap/llms) have 5s timeouts; unreachable → related checks become `na` with a note, never `fail`.
- Restricted pages (chrome://, chrome web store, PDFs) → popup explains, no injection attempted.
- SPA navigation: result cached per tab + URL; re-analyze button in popup.

## 10. Stack & project layout

TypeScript, Vite (multi-entry: background, content, probe, popup, report), Preact, Vitest. No other runtime dependencies.

```
storechecker/
  manifest.json          # MV3; permissions: activeTab, scripting, storage
  src/
    background.ts
    content.ts
    probe.ts
    detect/   (salla.ts, shopify.ts, zid.ts, basic/*.ts, resolve.ts)
    analyze/  (colors.ts, languages.ts, currencies.ts, tech.ts, profile.ts)
    score/    (engine.ts, checks/{onpage,technical,structured,geo}.ts)
    i18n/     (index.ts, ar.ts, en.ts)
    popup/    (popup.html, popup.tsx, components/)
    report/   (report.html, report.tsx, components/)
    types.ts
  tests/
    fixtures/ (salla-laverne.html + config JSON, shopify-*.html, zid-*.html, wordpress.html, ...)
    detect/ analyze/ score/
  docs/superpowers/specs/
```

## 11. Testing

- **Unit (Vitest + happy-dom):** every detector against saved fixtures (real captured HTML + config JSON: laverne.com for Salla, one Shopify store, one Zid store, WordPress, Webflow, a non-store page); every scoring check with minimal pass/warn/fail fixtures; i18n completeness (every key in both languages).
- **Manual smoke before release:** load unpacked, run against one live store per deep platform + a non-store page; verify popup states, report rendering in both languages, print export.

## 12. Design Capture & Rebuild Handoff

A section in the report page that captures the store's **design identity** — tokens and structure only — so a merchant/developer can rebuild it natively on Salla. Three export modes: **copy a Claude Code handoff prompt**, **copy the design profile as JSON text**, **download the profile as a .json file**.

**Non-negotiable rules (from product owner):**
- Extract tokens and structure only: colors, font, radius, spacing, section types and order.
- Never extract or reproduce the store's logo, product images, or written copy.
- Never invent a value: every token is marked `extracted`, `inferred`, `mapped`, or `default`; unreadable fields are listed in an `unread` report, not guessed.
- Never invent Salla dashboard URLs or marketplace links — settings referred to by name only.

**Captured signals** (added to `PageSignals.designRaw`): computed styles of `body`/first heading/primary-ish button (font-family, font-size, colors, border-radius), the fixed Salla CSS var list (`--color-primary`, `--color-primary-dark`, `--color-primary-light`, `--color-primary-reverse`, `--font-main`), `[id^="shopify-section"]` types, and a heuristic scan of top-level `main`/`section` blocks (tag, class sample, image/heading counts, price/video presence — text sampled only for classification, never exported).

**Design profile** (pure module `src/design/`): all colors converted to hex; font mapped to the nearest of the fixed Salla set — `DINNextLTArabic`, `Amazon-Ember`, `Apple`, `Dubai`, `Estedad` — recording what it mapped from; sections classified (hero-slider, quick-links, featured-products, testimonials, square-photos, store-features, video) with per-section confidence; for Salla sources, the installable theme id + version parsed from `theme.assets` (`themes/<id>/<version>/`) with the note that `theme.name` is only the store's instance id.

**Claude Code prompt generator branches:**
- **Salla source** → no code: an install plan — "Theme `<id>` version `<version>`, primary `<hex>`, dark mode, RTL — install that theme, then set these colors in theme settings."
- **Non-Salla source** → a self-contained handoff prompt for a forked theme-raed repo containing: the design profile JSON, a ready-to-paste `:root` block for `views/layouts/master.twig` (Twig vars + captured extras like `--radius-base`) plus the literal values to set as theme defaults, the section mapping table (hero-slider→component-photos-slider or custom `home.enhanced-slider`, quick-links→custom `home.main-links`, featured-products→component-featured-products, testimonials→component-testimonials, square-photos→component-square-photos, store-features→component-store-features, video→component-youtube; built-in features flagged vs custom components needing key/path/fields + .twig), and the instruction to write original Twig with proper twilight.json field schemas — nothing from the source store's markup, CSS, images, or copy.

Every export ends with the "what I couldn't read" list of inferred/default fields.

## 13. Salla-styled UI, tabbed popup, platform icons, automatic deep scan (v1.1)

**Salla design system skin** (per salla-acquisition-design-system): teal `#004956` is the only strong color (all primary actions, active tabs, headers); mint `#A4FFE5`/`#2CF2C7` as supporting tints; status colors Success `#2BBF86` / Warning `#FFBF69` / Danger `#F77479` / Info `#74ABF5` replace the current generic palette (score bands map to them). Surfaces `#FFFFFF`/`#F7F7F7`, text `#1A1A1A`/`#555555`, line `#ECECEC`. Radius: 8 inputs, 12 buttons (pill 999 for CTAs), 20 cards. Teal-tinted shadows (`0 8px 24px rgba(0,73,86,.08)`). Font: bundled IBM Plex Sans Arabic (400/500/700, OFL) behind the PingAR LT fallback chain — PingAR takes over if its files are added to `src/assets/fonts/`. RTL-first with CSS logical properties.

**Tabbed popup (~400px)**: platform banner (icon + name + confidence + store name), then tabs — **نظرة عامة** (score gauge, top gaps, full-report/re-analyze CTAs, pages-scanned chip), **التقييم** (4 group score bars with pass/warn/fail counts), **المتجر** (theme, languages, currencies, contacts, social links, app links), **التقنيات** (detected tech grouped by category).

**Platform icons**: official logo SVGs for Shopify/WordPress/WooCommerce/Wix/Squarespace/Webflow/BigCommerce bundled from the Simple Icons set (icons are CC0-1.0) in official brand colors; Salla, Zid, Magento, and OpenCart get brand-colored badge SVGs drawn in-repo (replaceable with official files). Generic badges for custom/unknown. Plus proper toolbar icons (16/32/48/128 PNG, teal brand mark).

**Automatic deep scan**: every analyze crawls the site from the content script (same-origin fetches under activeTab): candidate URLs discovered from nav anchors + sitemap, classified (product/category/policy/faq/about/blog), capped at ~11 pages with concurrency 3 and a 12s crawl budget; each page parsed via DOMParser and reduced to trimmed per-page signals (no scripts executed, no probe). Site report aggregates: per-page mini-audits (title/meta/H1/alt/Product-schema), product-schema coverage, alt coverage, duplicate titles, missing descriptions, per-type breakdown. Analyze timeout rises to 35s; the popup loading state says the site is being scanned. Report gains a "فحص صفحات الموقع" section: summary stat cards + per-page table + issues callouts. Failures degrade gracefully — a failed crawl still yields the current-page report plus a warning.

## 14. Full technology-stack detection + site-type verdict (v1.2)

**Problem observed:** on a non-store page the popup showed «غير معروفة … 0%» with an empty التقنيات tab. Cause: tech detection was 12 script-URL regexes over `scriptSrcs` only, and the MAIN-world probe read just the three platform config objects. The extension had far more evidence available than it used.

**Evidence sources added** (all already reachable, none requiring new permissions):
- **MAIN-world globals** — the probe additionally reports which of ~60 known globals exist and their versions where exposed (`jQuery.fn.jquery`, `angular.version.full`, `Vue.version`, `__NEXT_DATA__`/`next`, `__NUXT__`, `Alpine.version`, `React` devtools hook, Svelte marker, `Swiper`, `gsap`, `THREE`, `Chart`, `L`/`mapboxgl`/`google.maps`, `dataLayer`, `gtag`, `fbq`, `ttq`, `snaptr`, `hj`, `clarity`, `mixpanel`, `amplitude`, `Sentry`, `Stripe`, `paypal`, `Intercom`, `zE`, `Tawk_API`, …). Reads stay wrapped per-key; nothing throws into the page.
- **Response headers** — a same-origin conditional GET of the current URL exposes `server`, `x-powered-by`, `via`, `x-cache`, CDN/host markers (`cf-ray`, `x-vercel-id`, `x-amz-cf-id`, `x-nf-request-id`, `x-github-request-id`, `fly-request-id`), framework markers (`x-drupal-cache`, `x-shopify-stage`, `x-litespeed-cache`), and security headers (HSTS, CSP).
- **Existing DOM signals** used far more thoroughly: `generator` meta, asset domains in scripts **and** stylesheets/links, custom element tag names, `:root` CSS vars, inline-script bootstrap patterns, `data-*` framework attributes.

**Tracking-ID extraction** (the detail merchants act on): GA4 `G-…`, Google Ads `AW-…`, GTM `GTM-…`, Meta Pixel numeric id, TikTok `ttq.load` id, Snap Pixel id — parsed from script URLs and inline bootstrap code and shown beside the tool that owns them.

**Category taxonomy** (replaces the 6-value list): platform, framework, cms, js-library, ui-framework, hosting, cdn, server, analytics, pixel, tag-manager, chat, payment, bnpl, shipping, reviews, search, email-marketing, ab-testing, error-tracking, consent, fonts, video, maps, security, other. Every detected item carries `{name, category, version?, confidence, evidence}` — evidence is shown so a verdict is always checkable, and versions surface outdated libraries.

**Site-type verdict**: `StoreProfile.siteType: 'store' | 'website' | 'unknown'` — a known commerce platform ⇒ store; otherwise commerce signals (cart/checkout links, Product schema, price patterns, add-to-cart markers) decide. The popup banner states the verdict instead of showing a bare platform name, never renders a meaningless «0%», and on a non-store explains that store-specific sections are empty by design while still showing the full stack and the SEO/GEO audit. No tab is ever blank: each has an explicit empty state.

## 15. Merchant-first report + brand icons for the stack (v1.3)

**Problem:** the report read like a QA table dump — fix advice hidden behind row clicks, no prioritized plan, tech stack text-only. Merchants need to open the report and know what to do next.

**Tech brand icons:** a dev-time script fetches official logo SVGs from the Simple Icons CDN (MIT set) for every rule with a known slug (~65 of the ~95: React, Next.js, jQuery, Cloudflare, Vercel, GA4, GTM, Meta, TikTok, Hotjar, Stripe, PayPal, Klaviyo, Trustpilot, YouTube, …), committed under `src/assets/tech/` with a generated `name → asset` map. Tools without a slug (Salla, Zid, Tabby, Tamara, Moyasar, HyperPay, Tawk.to, Tidio, drawn-badge platforms…) render a fallback **letter badge** tinted by category. One `TechIcon` component used by the popup التقنيات tab and the report stack card. Platform logos stay as-is but become prominent in the new report hero.

**Report redesign (Salla-styled, merchant-first order):**
1. **Hero band** (dark teal, like the popup banner but full-width): platform logo on a white chip, store name, site-type + platform label, overall ScoreBadge (large), analyzed URL + date, language/print/copy actions.
2. **Executive summary card**: one bilingual verdict sentence assembled from score band + siteType + top gap count (e.g. «متجرك على سلة بدرجة ٦٥/١٠٠ — جيد، لكن ٧ إصلاحات ستحسّن ظهورك في البحث») + quick-stat chips (pages scanned, site size, schema coverage, tech count).
3. **خطة الإصلاح (Action plan)** — the centerpiece: every fail/warn check ranked by weight × severity, numbered rows showing status dot, localized check title, group chip, and the **fix advice visible inline** in the current language. Fails first. This is the section a merchant screenshots and works through.
4. Score dashboard (unchanged), site-scan section (unchanged), **stack card with TechIcons**, profile card, design capture.
5. Full check tables demoted to a collapsed `<details>` («كل الفحوصات») for auditors.

Print stylesheet keeps hero + summary + action plan on page one.

## 16. Out of scope for v1

Backend/shareable report links, historical tracking, page-speed/Core Web Vitals (needs external APIs), crawling beyond the current page + the three well-known files, Firefox/Safari ports, lead capture. The scoring engine is pure and UI-independent specifically so a v2 backend or web version can reuse it unchanged.
