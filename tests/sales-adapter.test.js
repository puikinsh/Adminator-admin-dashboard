import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { createSalesAnalyst } from '../scripts/sales-analyst.mjs';
import { getReport } from '../src/assets/scripts/2026/sales-data.mjs';

const handler = createSalesAnalyst({ apiKey: 'test-key', model: 'test-model' });

async function post(body, origin = 'http://localhost:3001') {
  const req = Readable.from([Buffer.from(body)]);
  req.method = 'POST';
  req.socket = { localPort: 3001 };
  req.headers = { host: 'localhost:3001', origin, 'content-type': 'application/json' };
  const res = new EventEmitter();
  res.writeHead = vi.fn(() => res);
  res.end = vi.fn();
  await handler(req, res);
  return res;
}

describe('sales analyst preview adapter', () => {
  it('sends the selected report aggregates to the model and returns plain text', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({
      choices: [{ message: { content: 'Example answer' } }],
    }));
    const filters = { channel: 'retail' };
    const res = await post(JSON.stringify({ question: 'Summarize sales', filters, summary: { currentCents: -1 } }));
    expect(res.end).toHaveBeenCalledWith(JSON.stringify({ answer: 'Example answer' }));
    const payload = JSON.parse(fetch.mock.calls[0][1].body);
    const context = JSON.parse(payload.messages[1].content);
    expect(context.revenueCents).toBe(getReport(filters).revenueCents);
    expect(context).not.toHaveProperty('rows');
  });

  it('rejects foreign origins, invalid input and oversized bodies before contacting the model', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    expect((await post('{}', 'https://example.org')).writeHead).toHaveBeenCalledWith(403);
    expect((await post('invalid json')).writeHead).toHaveBeenCalledWith(400);
    expect((await post('{"question":""}')).writeHead).toHaveBeenCalledWith(400);
    expect((await post('x'.repeat(17000))).writeHead).toHaveBeenCalledWith(413);
    expect(fetch).not.toHaveBeenCalled();
  });
});
