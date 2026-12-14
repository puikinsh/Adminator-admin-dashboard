import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, resolve, extname, sep } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import errorPage from './error-page.js';

const { isDocumentRequest, rootErrorLinks } = errorPage;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const types = {
  '.json': 'application/json; charset=utf-8',
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.avif': 'image/avif',
  '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2',
};

function sendBody(req, res, status, type, body) {
  res.writeHead(status, {
    'Content-Type': type,
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(req.method === 'HEAD' ? undefined : body);
}

export async function servePreview(req, res, analyst) {
  let pathname;
  try {
    if (analyst && req.url === '/api/sales-analyst') {
      await analyst(req, res);
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname.includes('\0')) {
      res.writeHead(400).end();
      return;
    }
    const file = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
    if (!file.startsWith(root + sep)) {
      res.writeHead(403).end();
      return;
    }
    let body = await readFile(file);
    if (analyst && extname(file) === '.html') {
      const meta = '<meta name="adminator-analyst-endpoint" content="/api/sales-analyst">';
      body = Buffer.from(body.toString('utf8').replace('</head>', `${meta}</head>`));
    }
    sendBody(req, res, 200, types[extname(file)] || 'application/octet-stream', body);
  } catch (error) {
    if (res.headersSent) {
      res.destroy();
      return;
    }
    if (error instanceof URIError || error.code === 'ERR_INVALID_URL') {
      res.writeHead(400).end();
      return;
    }
    const status = ['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code) ? 404 : 500;
    if (!pathname || !isDocumentRequest(req, pathname)) {
      res.writeHead(status).end();
      return;
    }
    let html;
    try {
      html = await readFile(resolve(root, `${status}.html`), 'utf8');
    } catch {
      html = `<!doctype html><html lang="en"><title>Error ${status}</title><main><h1>Error ${status}</h1><a href="/index.html">Back to dashboard</a></main></html>`;
    }
    sendBody(req, res, status, types['.html'], Buffer.from(rootErrorLinks(html)));
  }
}

export async function startPreview(port = 3001, { analyst } = {}) {
  try {
    await stat(resolve(root, 'index.html'));
  } catch {
    throw new Error('Build first: npm run release:minified');
  }
  const server = createServer((req, res) => servePreview(req, res, analyst));
  await new Promise((accept, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', accept);
  });
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let analyst;
  if (process.argv.includes('--analyst')) {
    const { createSalesAnalyst } = await import('./sales-analyst.mjs');
    analyst = createSalesAnalyst({ apiKey: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL });
  }
  const server = await startPreview(Number(process.env.PORT || 3001), { analyst });
  console.log(`Preview: http://127.0.0.1:${server.address().port}`);
}
