# Store Checker — فاحص المتاجر

Chrome extension that detects any store's platform (deep: Salla, Shopify, Zid),
profiles its theme/colors/languages/currencies, and scores SEO + AI-search
readiness with bilingual fix advice. Fully client-side — nothing leaves the browser.

## Features
- **Platform detection** with official platform logos and visible evidence — deep config
  extraction for Salla (`Salla.config.all()`), Shopify (`window.Shopify`), and Zid;
  fingerprints for WordPress/WooCommerce, Webflow, Wix, Squarespace, Magento,
  OpenCart, BigCommerce.
- **Salla-styled tabbed popup** (Arabic-first RTL, EN toggle): overview + score,
  group scores, store details (languages, currencies, contacts, social, apps),
  detected tech.
- **Automatic site scan**: every analysis crawls up to 12 same-origin pages
  (products, categories, policies, FAQ, about, blog) and reports product-schema
  coverage, alt coverage, duplicate titles, missing descriptions, and per-page scores.
- **Full technology stack**: ~95 fingerprints across 26 categories (frameworks,
  CMS, hosting/CDN/server via response headers, analytics, pixels with their
  tracking IDs, chat, payments/BNPL, reviews, search…) with versions read from
  page globals and evidence for every verdict.
- **Site-type verdict**: store / website / undetermined — a non-store page gets a
  clear explanation and a full stack + SEO audit instead of an empty popup.
- **SEO + GEO audit**: 26 checks across on-page, technical, structured data, and
  AI-search readiness — each failure with platform-aware bilingual fix advice.
- **Design capture**: export a store's design identity (tokens + section structure
  only) as a Claude Code rebuild prompt or JSON.

## Develop
- `npm install`
- `npm run build` → `dist/`
- `npm test`

## Licenses
Third-party assets (bundled font, platform icons) are attributed in [LICENSES.md](./LICENSES.md).

## Load in Chrome
1. `npm run build`
2. chrome://extensions → Developer mode → Load unpacked → select **`dist/`**
   (i.e. `~/storechecker/dist`, **not** the repo root — the root is source, not a
   loadable extension. Picking it gives "Could not load background script".)
3. Open any store page, click the Store Checker icon.
4. After a rebuild, hit the refresh icon on the extension card to pick up changes.

## Release smoke checklist (run in Chrome before shipping)
1. laverne.com → popup shows Salla + logo, store name, score; site-scan chip appears.
2. All four popup tabs render; language toggle flips AR/RTL ↔ EN/LTR everywhere.
3. A Shopify store (e.g. allbirds.com) → Shopify logo + theme name.
4. wordpress.org → WordPress detected with its logo.
5. Full report: Salla-styled shell, site-scan section with per-page table, print
   preview sane, Copy JSON works, swatches render, blob download saves
   `design-profile.json`.
6. On laverne.com, `technical.hreflang` reads **fail** (multilingual store without
   alternates) — confirms profile-aware checks.
7. Non-store page → generic score still renders; `chrome://` page → friendly message.
8. Design capture on a Salla store → install plan (no `:root` block); on Shopify →
   theme-raed handoff prompt.
9. Toolbar icon visible (teal + mint dot); no console errors from the extension in
   the page, popup, report, or service-worker consoles.
10. Google Maps (non-store) → «موقع ويب — ليس متجرًا» with a populated tech stack
    (React/Google globals etc.), no 0% confidence shown, store tab shows its
    empty-state message.
11. A Salla store → التقنيات tab lists the stack grouped by category with GA4/Meta
    tracking IDs where present; report shows the grouped «حزمة التقنيات» card.
