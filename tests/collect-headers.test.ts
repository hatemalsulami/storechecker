import { describe, it, expect, vi, afterEach } from 'vitest';
import { collectHeaders } from '../src/collect';

const withHeaders = (h: Record<string, string>) => ({
  headers: { get: (k: string) => h[k.toLowerCase()] ?? null },
}) as unknown as Response;

describe('collectHeaders', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    // @ts-expect-error cleanup
    delete globalThis.fetch;
  });

  it('keeps only headers of interest, lowercased keys', async () => {
    globalThis.fetch = vi.fn(async () => withHeaders({
      server: 'cloudflare', 'cf-ray': 'abc', 'x-powered-by': 'Next.js',
      'set-cookie': 'secret=1',
    })) as unknown as typeof fetch;
    const h = await collectHeaders('https://x.sa/');
    expect(h).toEqual({ server: 'cloudflare', 'cf-ray': 'abc', 'x-powered-by': 'Next.js' });
    expect(h!['set-cookie']).toBeUndefined();
  });
  it('returns null when the request fails, never throws', async () => {
    globalThis.fetch = vi.fn(async () => { throw new Error('down'); }) as unknown as typeof fetch;
    await expect(collectHeaders('https://x.sa/')).resolves.toBeNull();
  });
  it('truncates absurdly long header values', async () => {
    globalThis.fetch = vi.fn(async () => withHeaders({ server: 'x'.repeat(500) })) as unknown as typeof fetch;
    expect((await collectHeaders('https://x.sa/'))!.server.length).toBe(200);
  });
});
