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
