import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getUsageReport, formatCost, LATEST_DAY, MODELS, PERIODS } from '../src/assets/scripts/2026/usage-model.js';

describe('sample AI usage', () => {
  it('uses the sample calendar and includes both ends of each reporting period', () => {
    const expected = [
      ['7d', '2026-12-04', LATEST_DAY, 7],
      ['30d', '2026-11-11', LATEST_DAY, 30],
      ['month', '2026-12-01', LATEST_DAY, 10],
      ['previous-month', '2026-11-01', '2026-11-30', 30],
    ];
    for (const [period, start, end, days] of expected) {
      const report = getUsageReport({ period });
      const dates = report.daily.map(row => row.date);
      expect([report.start, report.end]).toEqual([start, end]);
      expect([dates[0], dates.at(-1), new Set(dates).size]).toEqual([start, end, days]);
      expect(dates).toEqual([...dates].sort());
    }
  });

  it('reconciles daily and model breakdowns for every filter combination', () => {
    for (const period of PERIODS) {
      for (const model of ['all', ...MODELS.map(item => item.id)]) {
        const { totals, byModel, daily } = getUsageReport({ period: period.id, model });
        for (const breakdown of [daily, byModel]) {
          for (const metric of Object.keys(totals)) {
            expect(breakdown.reduce((sum, row) => sum + row[metric], 0)).toBe(totals[metric]);
          }
        }
        expect(totals.tokens).toBe(totals.inputTokens + totals.outputTokens);
        for (const row of byModel) {
          const rates = MODELS.find(item => item.id === row.id);
          expect(row.costMicros).toBe(row.inputTokens * rates.inputRate + row.outputTokens * rates.outputRate);
          expect(row.costMicros % 10000).toBe(0);
        }
        if (model !== 'all') expect(byModel.map(row => row.id)).toEqual([model]);
      }
    }
  });

  it('defaults unknown filters independently and returns fresh aggregates', () => {
    expect(getUsageReport(null)).toEqual(getUsageReport());
    const report = getUsageReport({ period: 'missing', model: 'aster-core' });
    expect(report).toEqual(getUsageReport({ model: 'aster-core' }));
    expect(getUsageReport({ period: 'month', model: 'missing' }).model).toBe('all');
    report.totals.tokens = -1;
    expect(getUsageReport({ model: 'aster-core' }).totals.tokens).toBeGreaterThan(0);
    expect(formatCost(getUsageReport().totals.costMicros)).toBe('$134.60');
  });
});

describe('monthly demo budget', () => {
  let model;
  const key = 'adminator-usage-monthly-budget-cents-v1';

  beforeEach(async () => {
    vi.resetModules();
    model = await import('../src/assets/scripts/2026/usage-model.js');
  });

  it('measures all month-to-date usage and leaves over-budget percentages unclipped', () => {
    const usage = model.getUsageReport({ period: 'month' }).totals;
    expect(model.getBudgetSnapshot()).toEqual({
      month: '2026-12', asOf: LATEST_DAY, budgetCents: 25000,
      spendMicros: usage.costMicros, percentUsed: 81.42, requests: usage.requests, tokens: usage.tokens,
    });
    expect(model.saveBudget('100.00').percentUsed).toBeCloseTo(203.55);
    expect(model.getUsageReport({ period: 'month' }).totals).toEqual(usage);
  });

  it('stores decimal dollars as integer cents, then reads changes made in another tab', async () => {
    const listener = vi.fn();
    window.addEventListener('usage-budget-change', listener, { once: true });
    expect(model.saveBudget(' 320.01 ').budgetCents).toBe(32001);
    expect(listener).toHaveBeenCalledOnce();
    vi.resetModules();
    const reloaded = await import('../src/assets/scripts/2026/usage-model.js');
    expect(reloaded.getBudgetSnapshot().budgetCents).toBe(32001);
    localStorage.setItem(key, '19050');
    expect(model.getBudgetSnapshot().budgetCents).toBe(19050);
    localStorage.removeItem(key);
    expect(model.getBudgetSnapshot().budgetCents).toBe(25000);
  });

  it('validates input without overwriting a valid budget', () => {
    expect(model.saveBudget(1000000).budgetCents).toBe(100000000);
    expect(model.saveBudget('.01').budgetCents).toBe(1);
    for (const value of [0, -1, 0.001, '1000000.01', '12.3.4', '2e3', '0x10', '', '  ', NaN, Infinity, null, {}, true]) {
      expect(() => model.saveBudget(value)).toThrow(/budget/i);
      expect(model.getBudgetSnapshot().budgetCents).toBe(1);
    }
  });

  it('restores the default after a malformed stored budget', () => {
    for (const raw of ['101.2', '1e3', '-500', '0', '100000001']) {
      localStorage.setItem(key, raw);
      expect(model.getBudgetSnapshot().budgetCents).toBe(25000);
    }
    expect(model.saveBudget(40.50).budgetCents).toBe(4050);
  });

  it('keeps the most recent budget in memory after denied writes or reads', () => {
    localStorage.setItem(key, '5000');
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('Quota'); });
    expect(model.saveBudget(60).budgetCents).toBe(6000);
    expect(model.getBudgetSnapshot().budgetCents).toBe(6000);
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new Error('Blocked'); });
    expect(model.saveBudget(75).budgetCents).toBe(7500);
    expect(model.getBudgetSnapshot().budgetCents).toBe(7500);
  });
});
