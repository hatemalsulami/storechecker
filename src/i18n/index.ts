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
