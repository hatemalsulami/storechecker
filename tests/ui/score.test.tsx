// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { render } from 'preact';
import { ScoreBadge, gradeColor } from '../../src/ui/Score';

describe('ScoreBadge', () => {
  it('renders the score number', () => {
    const host = document.createElement('div');
    render(<ScoreBadge score={73} size={80} />, host);
    expect(host.textContent).toContain('73');
  });
  it('grade colors follow the bands', () => {
    expect(gradeColor(95)).toBe('#2BBF86');
    expect(gradeColor(75)).toBe('#2CF2C7');
    expect(gradeColor(55)).toBe('#FFBF69');
    expect(gradeColor(20)).toBe('#F77479');
  });
});
