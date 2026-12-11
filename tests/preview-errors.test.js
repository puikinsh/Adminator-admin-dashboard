import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { servePreview } from '../scripts/preview.mjs';

vi.mock('node:fs/promises', async importOriginal => ({
  ...await importOriginal(),
  readFile: vi.fn(),
}));

const recovery = '<link href="theme.css"><script src="runtime.js"></script><a href="index.html">Back to dashboard</a><a href="">Try again</a>';
const missing = () => Object.assign(new Error('Missing fixture'), { code: 'ENOENT' });

async function request(url, { method = 'GET', headers = {}, analyst } = {}) {
  const res = {
    writeHead(status, responseHeaders = {}) {
      this.status = status;
      this.headers = responseHeaders;
      return this;
    },
    end(body) { this.body = body?.toString() || ''; },
  };
  await servePreview({ url, method, headers }, res, analyst);
  return res;
}

describe('preview recovery pages', () => {
  it('serves a nested document at its original 404 status with working dashboard and asset URLs', async () => {
    readFile.mockImplementation(async file => {
      if (basename(file) === '404.html') return recovery;
      throw missing();
    });
    const path = '/archived/quarter-one.html?sort=old';
    const page = await request(path, { headers: { 'sec-fetch-dest': 'document' } });
    expect(page.status).toBe(404);
    expect(page.headers['Content-Type']).toMatch(/^text\/html/);
    const doc = new DOMParser().parseFromString(page.body, 'text/html');
    expect(doc.querySelector('link').getAttribute('href')).toBe('/theme.css');
    expect(doc.querySelector('script').getAttribute('src')).toBe('/runtime.js');
    expect(doc.querySelector('a').getAttribute('href')).toBe('/index.html');
    const head = await request(path, { method: 'HEAD' });
    expect(head.status).toBe(404);
    expect(head.headers).toEqual(page.headers);
    expect(head.body).toBe('');
    expect(head.headers['Content-Length']).toBe(Buffer.byteLength(page.body));
  });

  it('lets a retry recover the same nested URL and query after a transient 500', async () => {
    const recovered = '<h1>Recovered report</h1>';
    readFile.mockRejectedValueOnce(Object.assign(new Error('Read failed'), { code: 'EIO' }))
      .mockResolvedValueOnce(recovery)
      .mockResolvedValueOnce(Buffer.from(recovered));
    const path = '/reports/today.html?view=summary&sort=total';
    const page = await request(path);
    expect(page.status).toBe(500);
    expect(readFile.mock.calls.at(-1)[0]).toMatch(/\/500\.html$/);
    const doc = new DOMParser().parseFromString(page.body, 'text/html');
    const retry = Array.from(doc.links).find(link => link.textContent === 'Try again');
    const target = new URL(retry.getAttribute('href'), new URL(path, 'http://localhost'));
    expect(target.pathname + target.search).toBe(path);
    const next = await request(target.pathname + target.search);
    expect(next.status).toBe(200);
    expect(next.body).toBe(recovered);
  });

  it('keeps build assets, APIs, and non-document fetches out of the HTML fallback', async () => {
    readFile.mockRejectedValue(missing());
    for (const [url, headers] of [
      ['/missing.js', { accept: 'text/html' }],
      ['/assets/icons/missing', { accept: '*/*' }],
      ['/api/not-here', { accept: 'text/html' }],
      ['/missing.html', { accept: 'application/json' }],
      ['/missing.html', { 'sec-fetch-dest': 'script' }],
    ]) {
      const page = await request(url, { headers });
      expect(page.status).toBe(404);
      expect(page.body).toBe('');
    }
    const api = await request('/api/sales-analyst', { method: 'POST', analyst: vi.fn().mockRejectedValue(new Error('Unavailable')) });
    expect(api.status).toBe(500);
    expect(api.body).toBe('');
  });

  it('keeps malformed paths, traversal, and unsupported methods distinct from missing pages', async () => {
    expect((await request('/oops%')).status).toBe(400);
    expect((await request('/x%00')).status).toBe(400);
    expect((await request('/..%2foutside.html')).status).toBe(403);
    const post = await request('/missing.html', { method: 'POST' });
    expect(post.status).toBe(405);
    expect(post.headers.Allow).toBe('GET, HEAD');
  });

  it('keeps the dashboard link available if the error template cannot be read', async () => {
    readFile.mockRejectedValue(missing());
    const page = await request('/somewhere/missing');
    expect(page.status).toBe(404);
    expect(page.body).toContain('href="/index.html"');
  });
});
