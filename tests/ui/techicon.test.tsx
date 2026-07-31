// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { render } from 'preact';
import { TechIcon } from '../../src/ui/TechIcon';

describe('TechIcon', () => {
  it('renders an img with the mapped src for a known name', () => {
    const host = document.createElement('div');
    render(<TechIcon name="Shopify" category="platform" size={18} />, host);
    const img = host.querySelector('img');
    expect(img).not.toBeNull();
    expect(img?.getAttribute('src')).toBe('/assets/tech/shopify.svg');
  });

  it('renders a letter badge span for an unknown name', () => {
    const host = document.createElement('div');
    render(<TechIcon name="TotallyUnknownTech" category="analytics" size={18} />, host);
    const img = host.querySelector('img');
    expect(img).toBeNull();
    const span = host.querySelector('span.tech-letter');
    expect(span).not.toBeNull();
    expect(span?.textContent).toBe('T');
    expect(span?.getAttribute('data-category')).toBe('analytics');
  });
});
