import { afterEach, describe, expect, it, vi } from 'vitest';
import { initAnalystPage } from '../src/assets/scripts/2026/analyst.js';
import { localAnswer, serverAnswer } from '../src/assets/scripts/2026/analyst-answers.js';
import { getReport, formatMoney } from '../src/assets/scripts/2026/sales-data.mjs';

function setup(search = '') {
  history.replaceState(null, '', `/analyst.html${search}`);
  document.body.innerHTML = '<div data-analyst-page></div>';
  initAnalystPage();
  return document.querySelector('[data-analyst-page]');
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  history.replaceState(null, '', '/');
});

describe('sales analyst', () => {
  it('opens with a comparison and the source orders for the selected period, channel and day', () => {
    const host = setup('?period=prior&channel=retail&day=2026-11-25');
    const report = getReport(new URLSearchParams(location.search));
    expect(host.querySelector('.analyst-mode').textContent).toBe('Local demo');
    expect(host.querySelector('[data-analyst-answer]').textContent).toContain(formatMoney(report.revenueCents));
    expect(host.querySelector('[data-analyst-orders]').getAttribute('href')).toBe('sales.html?period=prior&channel=retail&day=2026-11-25#orders');
  });

  it('handles an empty channel/day and unsupported questions', () => {
    const report = getReport({ channel: 'partner', day: '2026-12-06' });
    expect(localAnswer('What was the average order value?', report).title).toBe('No orders in this selection');
    expect(localAnswer('Predict revenue next year', report).hasEvidence).toBeFalsy();
  });

  it('stops a local response and retries the same question without duplicating it', async () => {
    vi.useFakeTimers();
    const host = setup();
    const field = host.querySelector('textarea');
    field.value = 'Draft question';
    host.querySelector('[data-analyst-suggestion]').click();
    expect(field.value).toBe('Draft question');
    expect(host.querySelector('[data-analyst-stop]').hidden).toBe(false);
    host.querySelector('[data-analyst-stop]').click();
    await vi.runAllTimersAsync();
    expect(host.querySelector('[data-analyst-retry]')).toBeTruthy();
    host.querySelector('[data-analyst-retry]').click();
    expect(field.value).toBe('Draft question');
    await vi.runAllTimersAsync();
    expect(host.querySelectorAll('.analyst-user')).toHaveLength(1);
    expect(host.querySelectorAll('[data-analyst-answer]')).toHaveLength(2);
    expect(host.querySelector('[data-analyst-stop]').hidden).toBe(true);
  });

  it('submits with Enter and preserves Shift+Enter and IME composition', async () => {
    vi.useFakeTimers();
    const host = setup();
    const field = host.querySelector('textarea');
    field.value = 'How many orders?';
    for (const modifier of [{ shiftKey: true }, { isComposing: true }]) {
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ...modifier }));
    }
    expect(host.querySelector('.analyst-user')).toBeNull();
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await vi.runAllTimersAsync();
    expect(host.querySelector('.analyst-user').textContent).toBe('How many orders?');
    expect(field.value).toBe('');
    expect(host.querySelectorAll('[data-analyst-answer]')[1].textContent).toContain('Order count');
  });

  it('links the leading channel to precisely its own order rows', async () => {
    vi.useFakeTimers();
    const host = setup();
    host.querySelectorAll('[data-analyst-suggestion]')[1].click();
    await vi.runAllTimersAsync();
    const top = [...getReport().channels].sort((a, b) => b.revenueCents - a.revenueCents)[0];
    const sources = host.querySelectorAll('[data-analyst-orders]');
    expect(sources[1].getAttribute('href')).toBe(`sales.html?channel=${top.key}#orders`);
    expect(sources[1].textContent).toContain(`(${getReport({ channel: top.key }).rows.length})`);
  });

  it('displays a configured response as text and the report source as a local link', async () => {
    document.head.innerHTML = '<meta name="adminator-analyst-endpoint" content="/api/sales-analyst">';
    const answer = '<strong>Response from the configured server</strong>';
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ answer }) });
    vi.stubGlobal('fetch', fetch);
    const host = setup('?channel=retail');
    host.querySelector('[data-analyst-suggestion]').click();
    await vi.waitFor(() => expect(host.querySelectorAll('[data-analyst-answer]')).toHaveLength(2));
    const reply = host.querySelectorAll('[data-analyst-answer]')[1];
    expect(reply.querySelector('p').textContent).toBe(answer);
    expect(reply.querySelector('strong')).toBeNull();
    expect(reply.querySelector('a').getAttribute('href')).toBe('sales.html?channel=retail#orders');
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe(new URL('/api/sales-analyst', location.origin).href);
    expect(JSON.parse(options.body).filters).toEqual({ period: 'week', channel: 'retail', day: '' });
    expect(options.redirect).toEqual('error');
  });

  it('rejects off-origin endpoints and invalid server responses', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const report = getReport();
    await expect(serverAnswer('https://outside.invalid/sales', 'question', report)).rejects.toThrow('same origin');
    expect(fetch).not.toHaveBeenCalled();
    fetch.mockResolvedValue({ ok: true, json: async () => ({ answer: 42 }) });
    await expect(serverAnswer('/api/sales', 'question', report)).rejects.toThrow('empty answer');
  });
});
