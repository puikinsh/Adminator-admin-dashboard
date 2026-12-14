import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { JSDOM } from 'jsdom';

const root = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const pages = (await readdir(new URL('../src/', import.meta.url))).filter(file => file.endsWith('.html'));
for (const resource of ['orders', 'tasks', 'members']) {
  const name = `api/${resource}.json`;
  const source = await readFile(new URL(`../src/${name}`, import.meta.url), 'utf8');
  assert.equal(await readFile(resolve(root, name), 'utf8'), source, `Stale sample API file: ${name}`);
}
const sizes = new Map();
let largestRaw = 0;
let largestGzip = 0;
assert(pages.length > 0, 'Expected page templates in src/');
for (const page of pages) {
  const initial = new Set();
  const dom = new JSDOM(await readFile(resolve(root, page), 'utf8'));
  try {
    const assets = [...dom.window.document.querySelectorAll('script[src], link[rel="stylesheet"][href], img[src]')];
    for (const element of assets) {
      const reference = element.getAttribute('src') || element.getAttribute('href');
      if (/^(?:https?:|data:|\/\/)/.test(reference)) continue;
      const file = resolve(root, reference.split(/[?#]/)[0]);
      assert(file.startsWith(root + sep), `${page}: asset escapes dist/: ${reference}`);
      assert((await stat(file)).isFile(), `${page}: missing asset ${reference}`);
      if (element.tagName !== 'IMG') initial.add(file);
    }
  } finally {
    dom.window.close();
  }
  // Each HTML document has its own entry cost. Count shared files once per
  // document and keep the original budgets on every page, including its CSS.
  let raw = 0;
  let gzip = 0;
  for (const file of initial) {
    if (!sizes.has(file)) {
      const data = await readFile(file);
      sizes.set(file, { bytes: data.length, compressed: gzipSync(data).length });
    }
    const { bytes, compressed } = sizes.get(file);
    raw += bytes;
    gzip += compressed;
  }
  if (process.argv.includes('--budget')) {
    assert(raw <= 140 * 1024, `${page}: initial assets exceed 140 KiB: ${raw} bytes`);
    assert(gzip <= 35 * 1024, `${page}: initial gzip assets exceed 35 KiB: ${gzip} bytes`);
  }
  largestRaw = Math.max(largestRaw, raw);
  largestGzip = Math.max(largestGzip, gzip);
}
console.log(`Verified ${pages.length} pages and local asset references. Maximum initial JS/CSS: ${(largestRaw / 1024).toFixed(1)} KiB (${(largestGzip / 1024).toFixed(1)} KiB gzip).`);
