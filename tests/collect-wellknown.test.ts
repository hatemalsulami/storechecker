import { describe, it, expect, vi, afterEach } from 'vitest';
import { collectWellKnown } from '../src/collect';

function fakeResponse(ok: boolean, body: string): Response {
  return { ok, text: async () => body } as Response;
}

describe('collectWellKnown', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    // @ts-expect-error test cleanup
    delete globalThis.fetch;
  });

  it('fetches robots, llms and sitemap concurrently when all are OK', async () => {
    const calls: string[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.endsWith('/robots.txt')) return fakeResponse(true, 'User-agent: *\nDisallow:');
      if (url.endsWith('/llms.txt')) return fakeResponse(true, '# store info');
      if (url.endsWith('/sitemap.xml')) return fakeResponse(true, '<urlset></urlset>');
      throw new Error(`unexpected url ${url}`);
    }) as unknown as typeof fetch;

    const result = await collectWellKnown('https://shop.example');

    expect(result).toEqual({
      robots: 'User-agent: *\nDisallow:',
      sitemapOk: true,
      llms: '# store info',
      sitemapBody: '<urlset></urlset>',
      headers: null,
    });
    expect(calls.sort()).toEqual([
      'https://shop.example/llms.txt',
      'https://shop.example/robots.txt',
      'https://shop.example/sitemap.xml',
    ]);
  });

  it('robots 404 yields robots null', async () => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/robots.txt')) return fakeResponse(false, '');
      if (url.endsWith('/llms.txt')) return fakeResponse(false, '');
      if (url.endsWith('/sitemap.xml')) return fakeResponse(false, '');
      throw new Error(`unexpected url ${url}`);
    }) as unknown as typeof fetch;

    const result = await collectWellKnown('https://shop.example');

    expect(result.robots).toBeNull();
    expect(result.llms).toBeNull();
    expect(result.sitemapOk).toBe(false);
  });

  it('robots containing a Sitemap: line sets sitemapOk true even if /sitemap.xml itself 404s', async () => {
    const calls: string[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.endsWith('/robots.txt')) {
        return fakeResponse(true, 'User-agent: *\nDisallow:\nSitemap: https://shop.example/sitemap_index.xml');
      }
      if (url.endsWith('/llms.txt')) return fakeResponse(false, '');
      if (url.endsWith('/sitemap.xml')) return fakeResponse(false, '');
      throw new Error(`unexpected url ${url}`);
    }) as unknown as typeof fetch;

    const result = await collectWellKnown('https://shop.example');

    expect(result.sitemapOk).toBe(true);
    // The sitemap probe still runs concurrently with robots/llms — it is not
    // conditionally skipped just because robots.txt mentions a Sitemap: line.
    expect(calls).toContain('https://shop.example/sitemap.xml');
  });

  it('runs the three requests concurrently, not sequentially', async () => {
    const started: number[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      started.push(Date.now());
      await new Promise(r => setTimeout(r, 20));
      const url = String(input);
      if (url.endsWith('/robots.txt')) return fakeResponse(true, 'User-agent: *\nDisallow:');
      if (url.endsWith('/llms.txt')) return fakeResponse(true, 'x');
      return fakeResponse(true, '<urlset></urlset>');
    }) as unknown as typeof fetch;

    const t0 = Date.now();
    await collectWellKnown('https://shop.example');
    const elapsed = Date.now() - t0;

    expect(started.length).toBe(3);
    // Sequential would take >=60ms (3 x 20ms); concurrent should stay well under that.
    expect(elapsed).toBeLessThan(55);
  });

  it('fetch rejecting for all three resolves without throwing; sitemapOk is null (unknown), not false', async () => {
    globalThis.fetch = vi.fn(async () => { throw new Error('network down'); }) as unknown as typeof fetch;

    await expect(collectWellKnown('https://shop.example')).resolves.toEqual({
      robots: null,
      sitemapOk: null,
      llms: null,
      sitemapBody: null,
      headers: null,
    });
  });
});
