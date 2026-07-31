import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { t, initLang, persistLang, getLang, checkTitle } from '../i18n';
import type { UiKey } from '../i18n';
import { ScoreBadge, gradeColor } from '../ui/Score';
import { PlatformIcon } from '../ui/PlatformIcon';
import { TechIcon } from '../ui/TechIcon';
import { safeColor } from '../ui/safeColor';
import { groupTechByCategory } from '../ui/techGroups';
import { claudeCodePrompt, designProfileJson } from '../design/export';
import { buildActionPlan, verdictKey } from './actionPlan';
import type { AnalysisResult, Check, CheckGroup, PageType, SiteReport, TechItem } from '../types';
import '../ui/tokens.css';
import '../ui/fonts.css';
import './report.css';

const GROUPS: CheckGroup[] = ['onpage', 'technical', 'structured', 'geo'];
const STATUS_ICON: Record<Check['status'], string> = { pass: '✓', warn: '!', fail: '✕', na: '—' };
const PAGETYPE_KEY: Record<PageType, UiKey> = {
  product: 'pagetype_product', category: 'pagetype_category', policy: 'pagetype_policy',
  faq: 'pagetype_faq', about: 'pagetype_about', blog: 'pagetype_blog', other: 'pagetype_other',
};

function pagePath(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname + u.search || '/';
  } catch {
    return url;
  }
}

function SiteScanSection({ site }: { site: SiteReport }) {
  const pct = (v: number | null) => v == null ? '—' : `${Math.round(v * 100)}%`;
  return (
    <section class="card site-scan">
      <h2>{t('siteScan')}</h2>
      <div class="site-stats">
        <div class="stat-card">
          <span class="stat-value">{site.pagesScanned}</span>
          <span class="stat-label">{t('pagesScanned')}</span>
          {site.pagesFailed > 0 && (
            <span class="stat-sub">{site.pagesFailed} {t('scanFailedPages')}</span>
          )}
        </div>
        <div class="stat-card">
          <span class="stat-value">{pct(site.productSchemaCoverage)}</span>
          <span class="stat-label">{t('schemaCoverage')}</span>
        </div>
        <div class="stat-card">
          <span class="stat-value">{pct(site.altCoverage)}</span>
          <span class="stat-label">{t('altCoverageLabel')}</span>
        </div>
      </div>

      {site.inventory && (
        <div class="site-stats">
          <div class="stat-card">
            <span class="stat-value">{site.inventory.totalUrls}{site.inventory.truncated ? '+' : ''}</span>
            <span class="stat-label">{t('siteSize')}</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">{site.inventory.byType.product ?? 0}</span>
            <span class="stat-label">{t('invProducts')}</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">{site.inventory.byType.category ?? 0}</span>
            <span class="stat-label">{t('invCategories')}</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">{site.inventory.byType.blog ?? 0}</span>
            <span class="stat-label">{t('invBlog')}</span>
          </div>
          {site.inventory.newestLastmod && (
            <div class="stat-card">
              <span class="stat-value">{site.inventory.newestLastmod}</span>
              <span class="stat-label">{t('contentFreshness')}</span>
            </div>
          )}
        </div>
      )}

      {(site.duplicateTitles.length > 0 || site.missingDescriptions.length > 0 || (site.avgTextByType.product != null && site.avgTextByType.product < 300)) && (
        <div class="site-callouts">
          {site.avgTextByType.product != null && site.avgTextByType.product < 300 && (
            <div class="callout">
              <strong>{t('weakDescriptions')}</strong>
            </div>
          )}
          {site.duplicateTitles.length > 0 && (
            <div class="callout">
              <strong>{t('dupTitles')}</strong>
              <ul>
                {site.duplicateTitles.map((group, i) => (
                  <li key={i} dir="ltr">{group.map(pagePath).join(' · ')}</li>
                ))}
              </ul>
            </div>
          )}
          {site.missingDescriptions.length > 0 && (
            <div class="callout">
              <strong>{t('missingDesc')}</strong>
              <ul>
                {site.missingDescriptions.map(u => (
                  <li key={u} dir="ltr">{pagePath(u)}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <table class="site-table">
        <thead>
          <tr>
            <th>{t('page')}</th>
            <th>{t('type')}</th>
            <th>{t('overallScore')}</th>
            <th>{t('topIssueLabel')}</th>
          </tr>
        </thead>
        <tbody>
          {site.pageScores.map(ps => (
            <tr key={ps.url}>
              <td dir="ltr" class="page-path">{pagePath(ps.url)}</td>
              <td>{t(PAGETYPE_KEY[ps.pageType])}</td>
              <td><span class="score-chip" style={{ borderColor: gradeColor(ps.score) }}>{ps.score}</span></td>
              <td>{ps.topIssue ? t(ps.topIssue) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function StackSection({ tech }: { tech: TechItem[] }) {
  if (tech.length === 0) return null;
  const groups = groupTechByCategory(tech);
  return (
    <section class="card stack">
      <h2>{t('stack')} · {tech.length}</h2>
      {groups.map(([category, items]) => (
        <div key={category} class="stack-group">
          <div class="stack-category">{t(`techcat_${category}` as any)}</div>
          <ul class="stack-list">
            {items.map(item => (
              <li key={item.name} class="stack-row">
                <TechIcon name={item.name} category={item.category} size={18} />
                <span class="stack-line">
                  <strong>{item.name}</strong>
                  {item.version && <span title={t('version')}> · v{item.version}</span>}
                  <span class="stack-evidence"> · {item.evidence}</span>
                </span>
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
    </section>
  );
}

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
    // CSS can't force a <details> open — open the auditors' tables when printing.
    const openAll = () => document.querySelectorAll('details.all-checks').forEach(d => d.setAttribute('open', ''));
    window.addEventListener('beforeprint', openAll);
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
  const warnings = result.warnings ?? [];
  const lang = getLang();
  const analyzedAt = new Date(result.analyzedAt).toLocaleString(lang === 'ar' ? 'ar' : 'en');
  const plan = buildActionPlan(scores);
  const verdict = t(verdictKey(scores.overall))
    .replace('{score}', String(scores.overall))
    .replace('{fixes}', String(plan.length));
  const hostname = (() => { try { return new URL(result.pageUrl).hostname; } catch { return result.pageUrl; } })();
  const heroTitle = p.store.name || hostname;
  const heroSub = [
    p.detection.platform !== 'unknown' ? p.detection.platform : null,
    p.siteType ? t(`siteType_${p.siteType}` as any) : null,
  ].filter(Boolean).join(' · ');

  return (
    <div class="report">
      <header class="hero">
        <div class="hero-main">
          <div class="hero-icon"><PlatformIcon platform={p.detection.platform} size={40} /></div>
          <div class="hero-text">
            <h1>{heroTitle}</h1>
            <p class="hero-sub">{heroSub}</p>
            <p class="hero-meta" dir="ltr">{result.pageUrl}</p>
            <p class="hero-meta">{t('analyzedAt')}: {analyzedAt}</p>
          </div>
        </div>
        <div class="hero-side">
          <div class="hero-score"><ScoreBadge score={scores.overall} size={110} /></div>
          <div class="actions">
            <button onClick={toggleLang}>{getLang() === 'ar' ? 'EN' : 'ع'}</button>
            <button onClick={() => window.print()}>{t('exportPdf')}</button>
            <button onClick={() => navigator.clipboard.writeText(JSON.stringify(result, null, 2))}>{t('copyJson')}</button>
          </div>
        </div>
      </header>

      <section class="card summary">
        <p class="verdict">{verdict}</p>
        <div class="quick-stats">
          {result.site && <span class="chip">{result.site.pagesScanned} {t('pagesScanned')}</span>}
          {result.site?.inventory && <span class="chip">~{result.site.inventory.totalUrls} {t('siteSizePages')}</span>}
          {result.site && result.site.productSchemaCoverage != null && (
            <span class="chip">{Math.round(result.site.productSchemaCoverage * 100)}% {t('schemaCoverage')}</span>
          )}
          <span class="chip">{p.tech.length} {t('techCount')}</span>
        </div>
        {warnings.length > 0 && <p class="hint">{t('diagnostics')}: {warnings.join('، ')}</p>}
      </section>

      <section class="card plan">
        <h2>{t('actionPlan')}</h2>
        <p class="hint">{t('actionPlanSub')}</p>
        {plan.length === 0 ? (
          <p class="msg">{t('noFixes')}</p>
        ) : (
          <ol class="plan-list">
            {plan.map((c, i) => (
              <li key={c.id} class="plan-row">
                <span class="plan-num">{i + 1}</span>
                <div class="plan-body">
                  <div class="plan-head">
                    <span class={`status-dot ${c.status}`} />
                    <strong>{checkTitle(c.id)}</strong>
                    <span class="chip">{t(`group_${c.group}` as any)}</span>
                  </div>
                  {c.fix && <p class="plan-fix">{c.fix[lang]}</p>}
                  {c.evidence && <p class="plan-evidence">{c.evidence}</p>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section class="card profile">
        <h2>{t('storeProfile')}</h2>
        <dl>
          <dt>{t('platform')}</dt>
          <dd><PlatformIcon platform={p.detection.platform} size={28} /> {p.detection.platform} <small>({Math.round(p.detection.confidence * 100)}%)</small></dd>
          {p.theme?.name && <><dt>{t('theme')}</dt><dd>{p.theme.name} {p.theme.version ?? ''} <small>{p.theme.source ?? ''}</small></dd></>}
          <dt>{t('languages')}</dt>
          <dd>{p.languages.map(l => l.name ?? l.code).join('، ') || '—'}</dd>
          <dt>{t('currencies')}</dt>
          <dd>{p.currencies.map(c => c.code + (c.isDefault ? ' ★' : '')).join('، ') || '—'}</dd>
          <dt>{t('colors')}</dt>
          <dd class="swatches">{p.colors.palette.map(c => {
            const color = safeColor(c);
            return color ? <span key={c} class="swatch" style={{ background: color }} title={c} /> : null;
          })}</dd>
        </dl>
        <details>
          <summary>{t('evidence')}</summary>
          <ul>{p.detection.evidence.map((e, i) => <li key={i}><strong>{e.label}:</strong> {e.value}</li>)}</ul>
        </details>
      </section>

      <StackSection tech={p.tech} />

      <section class="card dashboard">
        <div class="overall"><ScoreBadge score={scores.overall} size={120} /><span>{t('overallScore')}</span></div>
        <div class="groups">
          {GROUPS.map(g => (
            <div key={g} class="group-badge" style={{ borderColor: gradeColor(scores.groups[g].score) }}>
              <span class="num">
                {scores.groups[g].applicable ? scores.groups[g].score : '—'}
              </span>
              <span>{t(`group_${g}` as any)}</span>
            </div>
          ))}
        </div>
      </section>

      {result.site && <SiteScanSection site={result.site} />}

      {result.designProfile && (
        <section class="card design">
          <h2>{t('designCapture')}</h2>
          <p class="hint">{t('designCaptureHint')}</p>
          <div class="design-actions">
            <button onClick={() => navigator.clipboard.writeText(claudeCodePrompt(result.designProfile))}>{t('copyBuildPrompt')}</button>
            <button onClick={() => navigator.clipboard.writeText(designProfileJson(result.designProfile))}>{t('copyStyleJson')}</button>
            <button onClick={() => {
              const blob = new Blob([designProfileJson(result.designProfile)], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = 'design-profile.json';
              a.click();
              URL.revokeObjectURL(a.href);
            }}>{t('downloadProfile')}</button>
          </div>
          {result.designProfile.unread.length > 0 && (
            <p class="hint">{t('unreadFields')}: {result.designProfile.unread.join('، ')}</p>
          )}
        </section>
      )}

      <details class="all-checks">
        <summary>{t('allChecksLabel')}</summary>
        {GROUPS.map(g => (
          <section key={g} class="card">
            <h2>{t(`group_${g}` as any)}</h2>
            <table>
              <tbody>{scores.groups[g].checks.map(c => <CheckRow key={c.id} c={c} />)}</tbody>
            </table>
          </section>
        ))}
      </details>
    </div>
  );
}

render(<App />, document.getElementById('app')!);
