import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.avif': 'image/avif',
  '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2',
};

export async function startPreview(port = 3001, { analyst } = {}) {
  try {
    await stat(resolve(root, 'index.html'));
  } catch {
    throw new Error('Build first: npm run release:minified');
  }
  const server = createServer(async (req, res) => {
    try {
      if (analyst && req.url === '/api/sales-analyst') {
        await analyst(req, res);
        return;
      }
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
      }
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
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
      res.writeHead(200, {
        'Content-Type': types[extname(file)] || 'application/octet-stream',
        'Content-Length': body.length,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch (error) {
      res.writeHead(error instanceof URIError ? 400 : 404).end();
    }
  });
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
