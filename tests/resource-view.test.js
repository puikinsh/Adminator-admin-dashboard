import { describe, expect, it, vi } from 'vitest';
import { renderResourceView } from '../src/assets/scripts/2026/resource-view.js';
import { items as orders } from '../src/api/orders.json';
import { items as tasks } from '../src/api/tasks.json';
import { items as members } from '../src/api/members.json';

const find = key => document.querySelector(`[data-resource-${key}]`);
const records = () => document.querySelectorAll('.resource-view tbody tr');
const metrics = () => Array.from(document.querySelectorAll('.rv-metric strong'), item => item.textContent);

function input(name, value) {
  find(name).value = value;
  find(name).dispatchEvent(new Event(name === 'filter' ? 'change' : 'input'));
}

describe('Reusable resource views', () => {
  it('paginates without changing totals and recalculates metrics for every matching order', () => {
    renderResourceView(document.body, { resource: 'orders', rows: orders, canExport: true });
    const all = metrics();
    expect(all[1]).toBe('7');
    expect(records()).toHaveLength(5);
    expect(records()[0].textContent).toContain('Dec 14, 2026');
    expect(find('prev').disabled).toBe(true);
    find('next').click();
    expect(find('count').textContent).toBe('6–7 of 7 orders');
    expect(find('next').disabled).toBe(true);
    expect(records()).toHaveLength(2);
    expect(metrics()).toEqual(all);
    input('filter', 'Partners');
    expect(metrics()).toEqual(['$3,240.00', '2', '$1,620.00']);
    expect(find('prev').disabled).toBe(true);
    input('search', '    FErn    ');
    expect(metrics()).toEqual(['$760.00', '1', '$760.00']);
    expect(find('count').textContent).toBe('1–1 of 1 order');
    input('search', 'nora');
    expect(records()).toHaveLength(0);
    expect(find('export').disabled).toBe(true);
    expect(find('clear').closest('p').hidden).toBe(false);
    find('clear').click();
    expect(document.activeElement).toBe(find('search'));
    expect(find('filter').value).toBe('');
    expect(find('export').disabled).toBe(false);
    expect(metrics()).toEqual(all);
    input('search', '$2,480.00');
    expect(records()).toHaveLength(1);
    expect(records()[0].textContent).toContain('Lighthouse Studio');
  });

  it('supports human-readable stage searches, optional dates and replacing a view with lower permissions', () => {
    renderResourceView(document.body, { resource: 'tasks', rows: tasks, canExport: true });
    expect(metrics()).toEqual(['2', '3', '2']);
    input('search', 'in progress');
    expect(records()).toHaveLength(2);
    input('search', 'unassigned');
    expect(records()[0].textContent).toContain('No date');
    renderResourceView(document.body, { resource: 'members', rows: members, canExport: false });
    expect(document.querySelectorAll('.resource-view')).toHaveLength(1);
    expect(find('export')).toBeNull();
    expect(find('search').value).toBe('');
    expect(metrics()).toEqual(['5', '1', '1']);
    input('filter', 'pending');
    expect(records()).toHaveLength(1);
    expect(records()[0].textContent).toContain('Leo Dubois');
    expect(records()[0].textContent).toContain('Pending');
    expect(metrics()).toEqual(['0', '1', '0']);
  });

  it('keeps independently mounted views isolated and treats API labels as text', () => {
    const row = { ...orders[0], customer: '<b>Customer</b>', channel: '<em>Channel</em>' };
    const left = document.createElement('div');
    const right = document.createElement('div');
    document.body.append(left, right);
    renderResourceView(left, { resource: 'orders', rows: [row] });
    renderResourceView(right, { resource: 'members', rows: members });
    expect(left.querySelector('b, em')).toBeNull();
    expect(left.querySelector('tbody').textContent).toContain(row.customer);
    expect(left.querySelector('select').textContent).toContain(row.channel);
    input('search', 'no match');
    expect(left.querySelectorAll('tbody tr')).toHaveLength(0);
    expect(right.querySelectorAll('tbody tr')).toHaveLength(5);
    expect(find('export')).toBeNull();
  });

  it('exports all matching rows with allowlisted fields, CSV escaping and neutralized formulas', async () => {
    const data = tasks.map((row, i) => ({ ...row, project: i ? 'Shared' : 'Other', extra: 'private' }));
    data[6].title = '=X("sample",2)';
    const names = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      names.push(this.download);
    });
    const createObjectURL = vi.fn(() => 'blob:tasks');
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL: vi.fn() });
    vi.useFakeTimers();
    try {
      renderResourceView(document.body, { resource: 'tasks', rows: data, canExport: true });
      input('search', 'shared');
      find('export').click();
      const csv = await createObjectURL.mock.lastCall[0].text();
      expect(names).toEqual(['tasks.csv']);
      expect(csv.split('\r\n')).toHaveLength(7);
      expect(csv).toContain(`task-redirect,"'=X(""sample"",2)",Shared`);
      expect(csv).not.toContain('Other');
      expect(csv).not.toContain('private');
      vi.runAllTimers();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:tasks');
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
});
