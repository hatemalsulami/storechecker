import { describe, it, expect } from 'vitest';
import { safeColor } from '../../src/ui/safeColor';

describe('safeColor', () => {
  it('accepts valid hex colors', () => {
    expect(safeColor('#fff')).toBe('#fff');
    expect(safeColor('#ffffff')).toBe('#ffffff');
    expect(safeColor('#ffffffaa')).toBe('#ffffffaa');
    expect(safeColor('#ABC123')).toBe('#ABC123');
  });
  it('accepts valid rgb/rgba/hsl/hsla colors with numeric args', () => {
    expect(safeColor('rgb(255, 0, 0)')).toBe('rgb(255, 0, 0)');
    expect(safeColor('rgba(255, 0, 0, 0.5)')).toBe('rgba(255, 0, 0, 0.5)');
    expect(safeColor('hsl(120, 50%, 50%)')).toBe('hsl(120, 50%, 50%)');
    expect(safeColor('hsla(120, 50%, 50%, 0.3)')).toBe('hsla(120, 50%, 50%, 0.3)');
  });
  it('rejects url() and expression() injection attempts', () => {
    expect(safeColor('url(https://evil.example/x.png)')).toBeNull();
    expect(safeColor('expression(alert(1))')).toBeNull();
    expect(safeColor('red url(javascript:alert(1))')).toBeNull();
  });
  it('rejects garbage and non-string input', () => {
    expect(safeColor('not-a-color')).toBeNull();
    expect(safeColor('')).toBeNull();
    // @ts-expect-error deliberately wrong type for a runtime guard test
    expect(safeColor(null)).toBeNull();
    // @ts-expect-error deliberately wrong type for a runtime guard test
    expect(safeColor(undefined)).toBeNull();
  });
});
