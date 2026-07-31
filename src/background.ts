import { buildProfile } from './analyze/profile';
import { buildDesignProfile } from './design/profile';
import { runChecks } from './score/engine';
import { allChecks } from './score/checks';
import { buildSiteReport } from './score/site';
import type { AnalysisResult, PageSignals } from './types';

const ANALYZE_TIMEOUT_MS = 35_000;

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
  try {
    const tab = await chrome.tabs.get(tabId);
    if (!tab.url || !/^https?:/.test(tab.url)) return { error: 'restricted' };
    const signalsPromise = waitForSignals(tabId);
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    await chrome.scripting.executeScript({ target: { tabId }, files: ['probe.js'], world: 'MAIN' });
    const signals = await signalsPromise;
    const profile = buildProfile(signals);
    const scores = runChecks(allChecks, signals, profile);
    const result: AnalysisResult = {
      profile, scores,
      designProfile: buildDesignProfile(signals, profile),
      analyzedAt: new Date().toISOString(),
      pageUrl: signals.url,
      warnings: [...signals.warnings],
      site: buildSiteReport(signals.pages, signals.siteInventory),
    };
    await chrome.storage.session.set({ [`result:${tabId}`]: result });
    return result;
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'analysis failed' };
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'analyze') {
    analyzeTab(msg.tabId).then(sendResponse).catch(e =>
      sendResponse({ error: e instanceof Error ? e.message : 'analysis failed' })
    );
    return true; // async response
  }
  if (msg?.type === 'open-report') {
    chrome.tabs.create({ url: chrome.runtime.getURL(`src/report/report.html?tab=${msg.tabId}`) });
  }
  return undefined;
});

// A stored result keyed by tabId becomes stale/orphaned the moment that tab
// closes — nothing else will ever reference it, so clean it up immediately
// rather than leaving it in session storage indefinitely.
chrome.tabs.onRemoved.addListener(tabId => chrome.storage.session.remove(`result:${tabId}`));
