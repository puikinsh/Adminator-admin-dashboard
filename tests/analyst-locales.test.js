import { afterEach, describe, expect, it, vi } from 'vitest';

async function analyst(lang) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.body.innerHTML = '<div data-analyst-page></div>';
  const { initLanguage, t } = await import('../src/assets/scripts/2026/i18n.js');
  await initLanguage();
  expect(document.documentElement.lang).toBe(lang);
  const { initAnalystPage } = await import('../src/assets/scripts/2026/analyst.js');
  initAnalystPage();
  return t;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
  document.documentElement.removeAttribute('lang');
  document.documentElement.removeAttribute('dir');
  history.replaceState(null, '', '/');
});

describe.each(['es', 'ar'])('local sales analyst in %s', lang => {
  it('uses the visible prompts as questions and preserves the report for follow-ups', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const t = await analyst(lang);
    const first = document.querySelector('[data-analyst-suggestion]');
    expect(first.textContent).not.toBe('How many orders?');
    expect(document.querySelector('[data-chat-title]').textContent).toBe(t('Weekly sales'));
    vi.useFakeTimers();
    first.click();
    await vi.runAllTimersAsync();
    expect(document.querySelector('.analyst-user').textContent).toBe(first.textContent);
    expect(document.querySelectorAll('.analyst-answer-title')[1].textContent).toBe(t('Order count'));
    expect(document.querySelectorAll('.analyst-answer p')[1].textContent).toContain(lang === 'es' ? '47 pedidos' : '٤٧');
    document.querySelector('[data-analyst-suggestion]').click();
    await vi.runAllTimersAsync();
    document.querySelectorAll('[data-analyst-suggestion]')[1].click();
    await vi.runAllTimersAsync();
    expect(document.querySelectorAll('[data-analyst-orders]')[3].getAttribute('href')).toBe('sales.html?period=prior&channel=retail#orders');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('recognizes localized metrics, rejects unsupported forecasts and keeps order names unchanged', async () => {
    const t = await analyst(lang);
    const { questions, followUps, localAnswer } = await import('../src/assets/scripts/2026/analyst-answers.js');
    const { getReport } = await import('../src/assets/scripts/2026/sales-data.mjs');
    const report = getReport();
    expect(localAnswer(t(questions[1]), report).channel).toBe('partner');
    expect(localAnswer(t(questions[2]), report).metric).toBe('average');
    expect(localAnswer(t(followUps(report.filters)[2]), report).filters.day).toBe('2026-12-04');
    expect(localAnswer(`? ${t(questions[0])}`, report).hasEvidence).toBeFalsy();
    const order = report.rows[0];
    const answer = localAnswer(order.id, report);
    expect(answer.orderId).toBe(order.id);
    expect(answer.text).toContain(order.customer);
    expect(answer.text).toContain(order.product);
  });
});
