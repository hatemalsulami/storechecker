import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { t, initLang, persistLang, getLang, checkTitle } from '../i18n';
import { ScoreBadge, gradeColor } from '../ui/Score';
import { PlatformIcon } from '../ui/PlatformIcon';
import { TechIcon } from '../ui/TechIcon';
import { groupTechByCategory } from '../ui/techGroups';
import type { AnalysisResult, Check, CheckGroup, StoreProfile } from '../types';
import '../ui/tokens.css';
import '../ui/fonts.css';
import './popup.css';

type State = 'loading' | 'done' | 'restricted' | 'error';
type TabId = 'overview' | 'scores' | 'store' | 'tech';

const PLATFORM_LABELS: Record<string, string> = {
  salla: 'Salla — سلة', shopify: 'Shopify', zid: 'Zid — زد',
  woocommerce: 'WooCommerce', wordpress: 'WordPress', webflow: 'Webflow',
  wix: 'Wix', squarespace: 'Squarespace', magento: 'Magento',
  opencart: 'OpenCart', bigcommerce: 'BigCommerce',
};

const GROUPS: CheckGroup[] = ['onpage', 'technical', 'structured', 'geo'];
const TABS: TabId[] = ['overview', 'scores', 'store', 'tech'];
const TAB_LABEL_KEY: Record<TabId, 'tab_overview' | 'tab_scores' | 'tab_store' | 'tab_tech'> = {
  overview: 'tab_overview', scores: 'tab_scores', store: 'tab_store', tech: 'tab_tech',
};

function statusCounts(checks: Check[]): { pass: number; warn: number; fail: number } {
  return checks.reduce(
    (acc, c) => {
      if (c.status === 'pass') acc.pass++;
      else if (c.status === 'warn') acc.warn++;
      else if (c.status === 'fail') acc.fail++;
      return acc;
    },
    { pass: 0, warn: 0, fail: 0 }
  );
}

function hostnameOf(url: string): string {
  try { return new URL(url).hostname; } catch { return url; }
}

function PlatformBanner({ p, result }: { p: StoreProfile; result: AnalysisResult }) {
  // siteType is absent on results stored by older versions — fall back, never render a raw key.
  const platformLabel = p.detection.platform === 'unknown' ? t(`siteType_${p.siteType ?? 'unknown'}` as any)
    : p.detection.platform === 'custom' ? t('customPlatform')
    : PLATFORM_LABELS[p.detection.platform] ?? p.detection.platform;
  const confidence = Math.round(p.detection.confidence * 100);
  const secondLine = p.store.name || hostnameOf(p.store.url || result.pageUrl);
  return (
    <div class="banner">
      <div class="banner-icon"><PlatformIcon platform={p.detection.platform} size={32} /></div>
      <div class="banner-info">
        <div class="banner-platform">{platformLabel}</div>
        {secondLine && <div class="banner-store">{secondLine}</div>}
        {p.detection.confidence > 0 && (
          <div class="banner-confidence">
            <span class="dot" /> {confidence}%
          </div>
        )}
      </div>
    </div>
  );
}

function TabBar({ active, onChange }: { active: TabId; onChange: (t: TabId) => void }) {
  return (
    <div class="tabbar">
      {TABS.map(tab => (
        <button
          key={tab}
          class={`tab ${tab === active ? 'active' : ''}`}
          onClick={() => onChange(tab)}
        >
          {t(TAB_LABEL_KEY[tab])}
        </button>
      ))}
    </div>
  );
}

function OverviewTab({ result, tabId, onReanalyze }: {
  result: AnalysisResult; tabId: number | null; onReanalyze: () => void;
}) {
  const site = result.site;
  const p = result.profile;
  return (
    <div class="tab-panel">
      {p.siteType && p.siteType !== 'store' && <div class="hint-card">{t('notStoreHint')}</div>}

      <div class="score-card">
        <ScoreBadge score={result.scores.overall} size={96} />
      </div>

      {result.scores.topGaps.length > 0 && (
        <ul class="gaps">
          {result.scores.topGaps.map(g => (
            <li key={g.id} class="gap-row">
              <span class={`status-dot ${g.status}`} />
              <span class="gap-text">{checkTitle(g.id)}</span>
            </li>
          ))}
        </ul>
      )}

      <button class="btn-primary" onClick={() => tabId && chrome.runtime.sendMessage({ type: 'open-report', tabId })}>
        {t('fullReport')}
      </button>
      <button class="btn-secondary" onClick={onReanalyze}>{t('reanalyze')}</button>

      <div class="tech-count-chip">{p.tech.length} {t('techCount')}</div>
      {site && <div class="pages-chip">{site.pagesScanned} {t('pagesScanned')}</div>}
      {site?.inventory && <div class="pages-chip">~{site.inventory.totalUrls} {t('siteSizePages')}</div>}
    </div>
  );
}

function ScoresTab({ result }: { result: AnalysisResult }) {
  return (
    <div class="tab-panel">
      {GROUPS.map(g => {
        const group = result.scores.groups[g];
        const counts = statusCounts(group.checks);
        const color = gradeColor(group.score);
        return (
          <div key={g} class="score-row">
            <div class="score-row-head">
              <span class="score-row-name">{t(`group_${g}` as any)}</span>
              <span class="score-row-num">{group.applicable ? group.score : '—'}</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style={{ width: `${group.applicable ? group.score : 0}%`, background: color }} />
            </div>
            <div class="check-chips">
              <span class="chip chip-pass">{counts.pass} {t('checksPassed')}</span>
              <span class="chip chip-warn">{counts.warn} {t('checksWarn')}</span>
              <span class="chip chip-fail">{counts.fail} {t('checksFailed')}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function StoreTab({ p }: { p: StoreProfile }) {
  const contacts = Object.entries(p.store.contacts ?? {});
  const social = Object.entries(p.store.social ?? {});
  const apps = p.store.apps ?? {};
  const hasApps = !!(apps.ios || apps.android);
  const hasStoreData = !!p.theme?.name || p.languages.length > 0 || p.currencies.length > 0
    || contacts.length > 0 || social.length > 0 || hasApps;

  if (!hasStoreData || (p.siteType && p.siteType !== 'store')) {
    return <div class="tab-panel"><p class="msg">{t('noStoreData')}</p></div>;
  }

  return (
    <div class="tab-panel">
      <dl class="def-list">
        {p.theme?.name && (
          <div class="def-row">
            <dt>{t('theme')}</dt>
            <dd>{p.theme.name}{p.theme.version ? ` ${p.theme.version}` : ''}</dd>
          </div>
        )}
        {p.languages.length > 0 && (
          <div class="def-row">
            <dt>{t('languages')}</dt>
            <dd class="chip-list">
              {p.languages.map(l => <span key={l.code} class="chip">{l.name ?? l.code}</span>)}
            </dd>
          </div>
        )}
        {p.currencies.length > 0 && (
          <div class="def-row">
            <dt>{t('currencies')}</dt>
            <dd>{p.currencies.map(c => c.code + (c.isDefault ? ' ★' : '')).join('، ')}</dd>
          </div>
        )}
        {contacts.length > 0 && (
          <div class="def-row">
            <dt>{t('contacts')}</dt>
            <dd class="link-list">
              {contacts.map(([key, value]) => (
                <a key={key} class="link" href={key.toLowerCase().includes('mail') ? `mailto:${value}` : `tel:${value}`}>
                  {value}
                </a>
              ))}
            </dd>
          </div>
        )}
        {social.length > 0 && (
          <div class="def-row">
            <dt>{t('social')}</dt>
            <dd class="link-list">
              {social.map(([key, value]) => (
                <a key={key} class="link" href={value} target="_blank" rel="noopener noreferrer">{key}</a>
              ))}
            </dd>
          </div>
        )}
        {hasApps && (
          <div class="def-row">
            <dt>{t('mobileApps')}</dt>
            <dd class="link-list">
              {apps.ios && <a class="link" href={apps.ios} target="_blank" rel="noopener noreferrer">iOS</a>}
              {apps.android && <a class="link" href={apps.android} target="_blank" rel="noopener noreferrer">Android</a>}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function TechTab({ p }: { p: StoreProfile }) {
  if (p.tech.length === 0) {
    return <div class="tab-panel"><p class="msg">{t('noTech')}</p></div>;
  }
  const groups = groupTechByCategory(p.tech);
  return (
    <div class="tab-panel">
      {groups.map(([category, items]) => (
        <div key={category} class="tech-group">
          <div class="tech-category">{t(`techcat_${category}` as any)}</div>
          <ul class="tech-list">
            {items.map(item => (
              <li key={item.name} class="tech-row">
                <TechIcon name={item.name} category={item.category} size={18} />
                <span class="tech-name">{item.name}</span>
                {item.version && <span class="chip tech-version" title={t('version')}>v{item.version}</span>}
                {item.ids && item.ids.length > 0 && (
                  <span class="chip-list" title={t('trackingIds')}>
                    {item.ids.map(id => <span key={id} class="chip chip-mono">{id}</span>)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function App() {
  const [state, setState] = useState<State>('loading');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [tabId, setTabId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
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
      else { setResult(res); setActiveTab('overview'); setState('done'); }
    } catch { setState('error'); }
  }

  async function toggleLang() {
    await persistLang(getLang() === 'ar' ? 'en' : 'ar');
    applyDir(); bump(x => x + 1);
  }

  const p = result?.profile;

  return (
    <div class="popup">
      <header>
        <h1>{t('appName')}</h1>
        <button class="lang" onClick={toggleLang}>{getLang() === 'ar' ? 'EN' : 'ع'}</button>
      </header>

      {state === 'loading' && (
        <div class="state-msg">
          <span class="spinner" />
          <p class="msg">{t('analyzing')}</p>
          <p class="msg hint">{t('analyzingSite')}</p>
        </div>
      )}
      {state === 'restricted' && <p class="msg">{t('restricted')}</p>}
      {state === 'error' && (
        <div class="state-msg">
          <p class="msg">{t('error')}</p>
          <button class="btn-secondary" onClick={analyze}>{t('retry')}</button>
        </div>
      )}

      {state === 'done' && result && p && (
        <>
          <PlatformBanner p={p} result={result} />
          <TabBar active={activeTab} onChange={setActiveTab} />
          {activeTab === 'overview' && <OverviewTab result={result} tabId={tabId} onReanalyze={analyze} />}
          {activeTab === 'scores' && <ScoresTab result={result} />}
          {activeTab === 'store' && <StoreTab p={p} />}
          {activeTab === 'tech' && <TechTab p={p} />}
        </>
      )}
    </div>
  );
}

render(<App />, document.getElementById('app')!);
