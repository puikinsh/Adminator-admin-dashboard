import template from '../src/usage.html?raw';
import { afterEach, describe, expect, it } from 'vitest';
import { initUsage } from '../src/assets/scripts/2026/usage.js';
import { MODELS, formatCost, getUsageReport, saveBudget } from '../src/assets/scripts/2026/usage-model.js';

const find = name => document.querySelector(`[data-usage-${name}]`);
let dispose;

function mount(query = '') {
  dispose?.();
  history.replaceState(null, '', `/usage.html${query}`);
  const page = new DOMParser().parseFromString(template, 'text/html');
  document.body.replaceChildren(page.querySelector('[data-usage-page]'));
  dispose = initUsage();
}

function select(name, value) {
  find(name).value = value;
  find(name).dispatchEvent(new Event('change'));
}

function submitBudget(value) {
  find('budget-input').value = value;
  find('budget-form').dispatchEvent(new Event('submit', { cancelable: true }));
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
});

describe('AI usage report', () => {
  it('renders the same costs in the headline, daily data, and model breakdown', () => {
    mount();
    const report = getUsageReport();
    expect(find('cost').textContent).toBe(formatCost(report.totals.costMicros));
    const dailyRows = [...find('days').rows];
    const models = [...find('models').rows];
    const toCents = cell => Math.round(Number(cell.textContent.replace(/[$,]/g, '')) * 100);
    expect(dailyRows).toHaveLength(report.daily.length);
    expect(dailyRows.reduce((total, row) => total + toCents(row.cells[1]), 0)).toBe(toCents(find('cost')));
    expect(models.reduce((total, row) => total + toCents(row.cells[2]), 0)).toBe(toCents(find('cost')));
    expect(find('line').getAttribute('d')).toMatch(/^M/);
  });

  it('filters both charts and totals, keeping the monthly budget independent', () => {
    mount();
    const budget = find('spend').textContent;
    const line = find('line').getAttribute('d');
    select('period', 'previous-month');
    select('model', 'aster-mini');
    const report = getUsageReport({ period: 'previous-month', model: 'aster-mini' });
    expect(find('cost').textContent).toBe(formatCost(report.totals.costMicros));
    expect(find('models').rows).toHaveLength(1);
    expect(find('models').textContent).toContain('100%');
    expect(find('days').rows).toHaveLength(30);
    expect(find('line').getAttribute('d')).not.toBe(line);
    expect(find('spend').textContent).toBe(budget);
    const query = new URLSearchParams(location.search);
    expect(query.get('period')).toBe('previous-month');
    expect(query.get('model')).toBe('aster-mini');
  });

  it('shows the selected models’ input and output rates in a collapsed disclosure', () => {
    mount();
    const disclosure = find('rates').closest('details');
    expect(disclosure.open).toBe(false);
    const rates = () => [...find('rates').rows].map(row => [...row.cells].map(cell => cell.textContent));
    const expected = MODELS.map(item => [item.name, formatCost(item.inputRate * 1_000_000), formatCost(item.outputRate * 1_000_000)]);
    expect(rates()).toEqual(expected);
    disclosure.open = true;
    select('model', MODELS[1].id);
    expect(rates()).toEqual([expected[1]]);
    expect(disclosure.open).toBe(true);
  });

  it('restores a linked report and responds to browser history navigation', () => {
    mount('?period=month&model=aster-core');
    expect(find('period').value).toBe('month');
    expect(find('model').value).toBe('aster-core');
    history.replaceState(null, '', '/usage.html?period=unknown&model=missing');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(find('period').value).toBe('7d');
    expect(find('model').value).toBe('all');
  });

  it('rejects invalid budgets and shows over-budget usage after reload', () => {
    mount();
    find('edit').click();
    expect(document.activeElement).toBe(find('budget-input'));
    submitBudget('-1');
    expect(find('budget-form').hidden).toBe(false);
    expect(find('budget-input').getAttribute('aria-invalid')).toBe('true');
    submitBudget('100');
    expect(find('budget-form').hidden).toBe(true);
    expect(document.activeElement).toBe(find('edit'));
    expect(find('remaining').textContent).toContain('over budget');
    expect(find('progress').value).toBe(100);
    mount();
    expect(find('limit').textContent).toBe('of $100.00');
    expect(find('percent').textContent).toMatch(/^[1-9]\d{2}/);
  });

  it('refreshes budget changes without replacing the open draft, and Escape discards the draft', () => {
    mount();
    find('edit').click();
    find('budget-input').value = '314';
    saveBudget('400');
    expect(find('budget-input').value).toBe('314');
    expect(find('limit').textContent).toBe('of $400.00');
    find('budget-input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(find('budget-form').hidden).toBe(true);
    find('edit').click();
    expect(find('budget-input').value).toBe('400.00');
  });
});
