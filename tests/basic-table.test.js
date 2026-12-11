import { beforeEach, describe, expect, it, vi } from 'vitest';
import template from '../src/basic-table.html?raw';
import { initBasicTable } from '../src/assets/scripts/2026/basic-table.js';

const find = selector => document.querySelector(selector);
const orders = () => Array.from(find('#orders-table tbody').rows);
const sortBy = column => find(`[data-orders-sort="${column}"]`).click();

function search(value) {
  const input = find('[data-orders-search]');
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function setStatus(value) {
  const select = find('[data-orders-status]');
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

beforeEach(() => {
  const page = new DOMParser().parseFromString(template, 'text/html');
  document.body.replaceChildren(page.querySelector('[data-basic-table]'));
  initBasicTable();
});

describe('Basic table', () => {
  it('starts with the eight original orders and expands to fourteen distinct orders', () => {
    expect(orders().map(row => row.cells[0].textContent)).toEqual([
      '#1042', '#1041', '#1040', '#1039', '#1038', '#1037', '#1036', '#1035',
    ]);
    const expand = find('[data-orders-expand]');
    expect(find('[data-orders-count]').textContent).toBe('Showing 8 of 14 orders');
    initBasicTable();
    expand.click();
    expect(new Set(orders().map(row => row.cells[0].textContent)).size).toBe(14);
    expect(expand.getAttribute('aria-expanded')).toBe('true');
    expand.click();
    expect(orders()).toHaveLength(8);
  });

  it('applies a status and a case-insensitive query across the entire month', () => {
    setStatus('Active');
    expect(find('[data-orders-count]').textContent).toBe('Showing 8 of 9 matching orders');
    search('  iNeZ ');
    expect(orders().map(row => row.cells[0].textContent)).toEqual(['#1031']);
    expect(find('[data-orders-expand]').hidden).toBe(true);
    search('1030');
    expect(orders()[0].cells[1].textContent).toBe('Omar Ali');
    setStatus('Cancelled');
    expect(orders()).toHaveLength(0);
    expect(find('[data-orders-empty]').hidden).toBe(false);
    expect(find('[data-orders-export]').disabled).toBe(true);
    find('[data-orders-reset]').click();
    expect(orders()).toHaveLength(8);
    expect(find('[data-orders-status]').value).toBe('');
    expect(document.activeElement).toBe(find('[data-orders-search]'));
    expect(find('[data-orders-export]').disabled).toBe(false);
  });

  it('sorts signed amounts numerically, dates chronologically and customers by name', () => {
    sortBy('amount');
    expect(orders().slice(0, 3).map(row => row.cells[5].textContent)).toEqual(['−$49', '−$19', '$0']);
    sortBy('amount');
    expect(orders()[0].cells[5].textContent).toBe('$540');
    expect(find('[aria-sort]').getAttribute('aria-sort')).toBe('descending');
    sortBy('date');
    expect(orders()[0].querySelector('time').dateTime).toBe('2026-04-02');
    sortBy('customer');
    expect(orders()[0].cells[1].textContent).toBe('Anya Trent');
    expect(document.querySelectorAll('th[aria-sort]')).toHaveLength(1);
    expect(find('th[aria-sort="ascending"] button').dataset.ordersSort).toBe('customer');
    find('[data-orders-reset]').click();
    expect(find('th[aria-sort="descending"] button').dataset.ordersSort).toBe('order');
  });

  it('exports matching records in sort order including rows beyond the preview', async () => {
    const filenames = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      filenames.push(this.download);
    });
    const createObjectURL = vi.fn(() => 'blob:orders');
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL: vi.fn() });
    vi.useFakeTimers();
    try {
      setStatus('Active');
      sortBy('amount');
      find('[data-orders-export]').click();
      const activeLines = (await createObjectURL.mock.lastCall[0].text()).split('\r\n');
      expect(activeLines[0]).toBe('Order,Customer,Plan,Status,Date,Amount (USD)');
      expect(activeLines).toHaveLength(10);
      expect(activeLines[1]).toContain(',Active,2026-04-19,0');
      expect(activeLines.at(-1)).toContain(',Active,2026-04-13,540');

      setStatus('Cancelled');
      find('[data-orders-export]').click();
      expect((await createObjectURL.mock.lastCall[0].text()).split('\r\n').slice(1)).toEqual([
        '#1032,Theo Walsh,Team · monthly,Cancelled,2026-04-11,-49',
        '#1037,Jess Choi,Pro · monthly,Cancelled,2026-04-17,-19',
      ]);
      expect(filenames).toEqual(['monthly-orders-2026-04.csv', 'monthly-orders-2026-04.csv']);
      vi.runAllTimers();
      expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it('filters degraded and down services independently of order controls', () => {
    search('no match');
    const toggle = find('[data-services-attention]');
    toggle.click();
    const visible = () => [...document.querySelectorAll('#services-table tbody tr:not([hidden])')];
    expect(visible().map(row => row.cells[0].textContent)).toEqual(['postgres-replica', 'worker-pool']);
    expect(visible().map(row => row.cells[3].textContent)).toEqual(['96%', '78%']);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    find('[data-orders-reset]').click();
    expect(visible()).toHaveLength(2);
    toggle.click();
    expect(visible()).toHaveLength(5);
    expect(find('[data-services-count]').textContent).toBe('Showing all 5 services');
  });
});
