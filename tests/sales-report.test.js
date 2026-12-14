import { readFileSync } from 'node:fs';
import { describe, it, expect, vi } from 'vitest';
import { initSalesReport } from '../src/assets/scripts/2026/sales-report.js';
import { formatMoney, getReport, salesUrl } from '../src/assets/scripts/2026/sales-data.mjs';

const template = readFileSync('src/sales.html', 'utf8');
const find = name => document.querySelector(`[data-sales-${name}]`);

function mount(query = '') {
  history.replaceState(null, '', `/sales.html${query}`);
  const page = new DOMParser().parseFromString(template, 'text/html');
  document.body.replaceChildren(page.querySelector('[data-sales-report]'));
  initSalesReport();
}

function select(name, value) {
  find(name).value = value;
  find(name).dispatchEvent(new Event('change'));
}

describe('Sales report', () => {
  it('updates order totals, comparison, and analyst context from the chart or URL', () => {
    mount('?channel=retail');
    const dateButton = find('day');
    const day = dateButton.dataset.salesDay;
    dateButton.focus();
    dateButton.click();
    const filters = { channel: 'retail', day };
    const report = getReport(filters);
    expect(find('revenue').textContent).toBe(formatMoney(report.revenueCents));
    expect(document.querySelectorAll('[data-sales-order]')).toHaveLength(report.rows.length);
    expect(document.querySelectorAll('[data-sales-day]')).toHaveLength(7);
    expect(document.activeElement.dataset.salesDay).toBe(day);
    expect(document.querySelector('[data-analyst-open]').getAttribute('href')).toBe(salesUrl('analyst.html', filters));
    expect(location.search).toContain(`day=${day}`);

    history.replaceState(null, '', '/sales.html?period=prior');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(find('period').value).toBe('prior');
    expect(find('channel').value).toBe('all');
    expect(find('clear-day').hidden).toBe(true);
    expect(find('revenue').textContent).toBe(formatMoney(getReport({ period: 'prior' }).revenueCents));
  });

  it('restores a saved view after navigating away and reopening the report', () => {
    mount('?channel=partner');
    const day = find('day').dataset.salesDay;
    find('day').click();
    find('save').click();
    mount();
    find('restore').click();
    expect(find('channel').value).toBe('partner');
    expect(document.querySelector('[data-sales-day][aria-pressed=true]').dataset.salesDay).toBe(day);
    select('period', 'prior');
    expect(find('clear-day').hidden).toBe(true);
  });

  it('shows order line details and closes them with the same button', () => {
    mount();
    const order = find('order');
    const detail = document.getElementById(order.getAttribute('aria-controls'));
    order.click();
    expect(order.getAttribute('aria-expanded')).toBe('true');
    expect(detail.hidden).toBe(false);
    expect(detail.textContent).toContain(getReport().rows[0].product);
    order.click();
    expect(detail.hidden).toBe(true);
  });

  it('reveals and focuses a linked order, then drops its link on close', () => {
    mount('?period=prior&order=ORD-10522');
    const order = find('order');
    expect(order.dataset.salesOrder).toBe('ORD-10522');
    expect(order.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(order);
    expect(document.getElementById(order.getAttribute('aria-controls')).hidden).toBe(false);
    order.click();
    expect(location.search).toBe('?period=prior');
    mount('?order=ORD-10522');
    expect(document.querySelector('[data-sales-order][aria-expanded=true]')).toBeNull();
    mount('?order=%22%5D');
    expect(document.querySelector('[data-sales-order][aria-expanded=true]')).toBeNull();
  });

  it('displays the empty selection and keeps the full chart available', () => {
    mount('?channel=partner&day=2026-12-06');
    expect(find('rows').textContent).toContain('No orders match this view.');
    expect(find('average').textContent).toBe('—');
    expect(find('export').disabled).toBe(true);
    find('clear-day').click();
    expect(find('export').disabled).toBe(false);
    expect(document.activeElement.dataset.salesDay).toBe('2026-12-06');
  });

  it('exports only the matching orders in a filtered view', async () => {
    mount('?channel=online');
    find('day').click();
    const report = getReport(new URLSearchParams(location.search));
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:sales');
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    find('export').click();
    const text = await createUrl.mock.calls[0][0].text();
    const lines = text.split('\r\n');
    expect(lines).toHaveLength(report.rows.length + 1);
    expect(lines[1]).toContain(report.rows[0].id);
    expect(lines.slice(1).every(row => row.includes('"Online store"'))).toBe(true);
  });
});
