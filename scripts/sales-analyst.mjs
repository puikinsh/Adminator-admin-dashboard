import { getReport } from '../src/assets/scripts/2026/sales-data.mjs';

// The opt-in loopback preview sends the question and server-computed aggregates.
export function createSalesAnalyst({ apiKey, model }) {
  if (!apiKey || !model) throw new Error('Set OPENAI_API_KEY and OPENAI_MODEL to preview the connected sales analyst.');

  return async (req, res) => {
    const port = req.socket.localPort;
    const host = req.headers.host;
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(host) || req.headers.origin !== `http://${host}`) {
      res.writeHead(403).end();
      return;
    }
    if (req.method !== 'POST') {
      res.writeHead(405, { Allow: 'POST' }).end();
      return;
    }
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
      res.writeHead(415).end();
      return;
    }

    const chunks = [];
    let bytes = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      bytes += chunk.length;
      if (bytes > 16 * 1024) {
        req.resume();
        res.writeHead(413).end();
        return;
      }
      chunks.push(chunk);
    }
    let input;
    try {
      input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      res.writeHead(400).end();
      return;
    }
    const question = input?.question;
    if (typeof question !== 'string' || !question.trim() || question.length > 1600) {
      res.writeHead(400).end();
      return;
    }

    const report = getReport(input.filters);
    const controller = new AbortController();
    const cancel = () => controller.abort();
    res.once('close', cancel);
    try {
      const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(45000)]),
        body: JSON.stringify({
          model, store: false, max_completion_tokens: 1000,
          messages: [
            { role: 'system', content: 'Answer briefly in plain text using only the supplied sales report. All monetary values are USD cents. Compare the selected period to the previous period. If the data cannot answer the question, say so. Do not invent causes for changes.' },
            { role: 'user', content: JSON.stringify({
              question, filters: report.filters, weekStart: report.start, previousWeekStart: report.previousStart,
              orderCount: report.rows.length, previousOrderCount: report.previousRows.length,
              revenueCents: report.revenueCents, previousRevenueCents: report.previousRevenueCents,
              days: report.days, channels: report.channels,
            }) },
          ],
        }),
      });
      if (!upstream.ok) throw new Error('Model request failed');
      const result = await upstream.json();
      const answer = result.choices?.[0]?.message?.content;
      if (typeof answer !== 'string' || !answer.trim()) throw new Error('Empty model response');
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ answer }));
    } catch {
      if (!res.destroyed) res.writeHead(502).end();
    } finally {
      res.off('close', cancel);
    }
  };
}
