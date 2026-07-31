export type Platform =
  | 'salla' | 'shopify' | 'zid'
  | 'woocommerce' | 'wordpress' | 'webflow' | 'wix' | 'squarespace'
  | 'magento' | 'opencart' | 'bigcommerce' | 'custom' | 'unknown';

export interface Evidence { label: string; value: string }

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

export interface Detection {
  platform: Platform;
  confidence: number; // 0..1
  evidence: Evidence[];
}

export interface ProbeStack {
  globals: string[];                  // canonical tech names whose global exists
  versions: Record<string, string>;   // canonical tech name -> version string
}

export interface ProbeData {
  salla?: Record<string, any> | null;
  shopify?: { global?: Record<string, any>; meta?: Record<string, any> | null } | null;
  zid?: Record<string, any> | null;
  stack?: ProbeStack | null;
}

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

export interface PageIssue { url: string; pageType: PageType; issue: string }  // issue = i18n key

export interface SiteInventory {
  totalUrls: number;
  byType: Partial<Record<PageType, number>>;
  sitemapCount: number;      // sitemap files parsed (1 + index children)
  newestLastmod?: string;    // raw lastmod of the most recent entry
  truncated: boolean;        // hit the 2000-loc or 3-child cap
}

// Type-only import — erased at compile time, no runtime dependency on i18n.
import type { en } from './i18n/en';

export interface SiteReport {
  pagesScanned: number;
  pagesFailed: number;
  byType: Partial<Record<PageType, { count: number; avgScore: number }>>;
  productSchemaCoverage: number | null;   // 0..1 over product pages, null if none scanned
  altCoverage: number | null;             // aggregate withAlt/total over all scanned pages
  duplicateTitles: string[][];            // groups of URLs sharing one title
  missingDescriptions: string[];          // urls
  pageScores: { url: string; pageType: PageType; score: number; topIssue?: keyof typeof en }[];
  inventory?: SiteInventory;
  avgTextByType: Partial<Record<PageType, number>>;   // mean textLength of ok pages per type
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
  fetched: { robots: string | null; sitemapOk: boolean | null; llms: string | null; sitemapBody: string | null; headers: Record<string, string> | null };
  warnings: string[];
  designRaw: DesignRaw;
  pages: PageScan[];
  siteInventory: SiteInventory | null;
}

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

export interface StoreProfile {
  detection: Detection;
  siteType: 'store' | 'website' | 'unknown';
  store: {
    name?: string; id?: string | number; url: string; country?: string;
    description?: string; social?: Record<string, string>;
    contacts?: Record<string, string>; apps?: { ios?: string; android?: string };
  };
  theme?: { name?: string; id?: string; version?: string; source?: string; isRtl?: boolean };
  colors: { primary?: string; text?: string; palette: string[]; isDark?: boolean };
  languages: { code: string; name?: string; isRtl?: boolean }[];
  currencies: { code: string; symbol?: string; isDefault?: boolean }[];
  tech: TechItem[];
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

import type { DesignProfile } from './design/profile';

export interface AnalysisResult {
  profile: StoreProfile;
  scores: ScoreReport;
  designProfile: DesignProfile;
  analyzedAt: string; // ISO
  pageUrl: string;
  warnings: string[];
  site?: SiteReport;
}
