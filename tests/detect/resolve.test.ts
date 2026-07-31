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
