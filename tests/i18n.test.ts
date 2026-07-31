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
