import { afterEach, describe, expect, it, vi } from 'vitest';
import template from '../src/billing.html?raw';
import { initBilling } from '../src/assets/scripts/2026/billing.js';
import { BILLING_KEY, changePlan, readBilling } from '../src/assets/scripts/2026/billing-store.js';
import { saveWorkspaceSettings, setMemberStatus } from '../src/assets/scripts/2026/workspace-store.js';
import { downloadInvoice } from '../src/assets/scripts/2026/billing-invoice.js';

vi.mock('../src/assets/scripts/2026/billing-invoice.js', () => ({ downloadInvoice: vi.fn() }));

const find = key => document.querySelector(`[data-billing-${key}]`);
const text = key => find(key).textContent;
const click = key => find(key).click();
let dispose;

function mount(query = '') {
  dispose?.();
  history.replaceState(null, '', `/billing.html${query}`);
  const page = new DOMParser().parseFromString(template, 'text/html');
  document.body.replaceWith(page.body);
  const dialog = find('dialog');
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => {
    dialog.open = false;
    dialog.dispatchEvent(new Event('close'));
  };
  dispose = initBilling();
  return dialog;
}

function filter(key, value) {
  find(key).value = value;
  find(key).dispatchEvent(new Event(key === 'year' ? 'change' : 'input'));
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
  vi.clearAllMocks();
});

describe('Billing page', () => {
  it('only mounts once and keeps seats and plan eligibility in sync with the member directory', () => {
    expect(initBilling()).toBeUndefined();
    mount();
    expect(initBilling()).toBeUndefined();
    expect(find('page').dataset.ready).toBe('true');
    expect(text('seats')).toContain('13');
    expect(text('requests')).toContain('34,892');
    expect(find('requests').querySelector('a').search).toBe('?period=month');
    click('change');
    expect(find('choose="starter"').disabled).toBe(true);
    expect(text('choices')).toContain('Reduce active members');
    for (const id of ['USR-1042', 'USR-1041', 'USR-1040']) setMemberStatus(id, 'suspended');
    expect(find('choose="starter"').disabled).toBe(false);
    click('choose="starter"');
    setMemberStatus('USR-1040', 'active');
    click('confirm');
    expect(find('dialog').querySelector('[role="alert"]').textContent).toContain('active members');
    expect(text('plan')).toBe('Team');
    click('back');
    expect(find('choose="starter"').disabled).toBe(true);
  });

  it('lets users revise a quote before saving and surfaces the new invoice even after filtering', () => {
    const dialog = mount();
    filter('year', '2025');
    click('change');
    expect(find('choose="team"').disabled).toBe(true);
    click('cycle="annual"');
    click('choose="team"');
    expect(text('details')).toContain('Team · Annual');
    expect(text('details')).toContain('$455.23');
    click('back');
    expect(find('cycle="annual"').getAttribute('aria-pressed')).toBe('true');
    click('choose="business"');
    expect(text('details')).toContain('−$34.77');
    expect(text('details')).toContain('$955.23');
    expect(text('plan')).toBe('Team');
    expect(localStorage.getItem(BILLING_KEY)).toBeNull();
    click('confirm');
    expect(dialog.open).toBe(false);
    expect(find('year').value).toBe('');
    expect(text('invoice')).toContain('INV-2026-013');
    expect(text('plan')).toBe('Business');
    expect(text('requests')).toContain('200,000');
    mount();
    expect(text('period')).toContain('year');
    expect(text('renewal')).toContain('Dec 10, 2027');
    click('change');
    click('cycle="monthly"');
    click('choose="team"');
    expect(text('details')).toContain('$941.00');
    click('confirm');
    expect(text('credit')).toContain('$941.00');
    expect(text('renewal')).toContain('$0.00 due');
  });

  it('schedules and resumes cancellation without changing invoice history', () => {
    mount();
    const rows = text('rows');
    click('cancel');
    click('back');
    expect(readBilling().cancelAtEnd).toBe(false);
    click('cancel');
    click('confirm');
    expect(document.activeElement).toBe(find('resume'));
    mount();
    expect(text('status')).toBe('Ending');
    expect(text('renewal')).toBe('Ends Jan 1, 2027');
    expect(find('change').hidden).toBe(true);
    click('resume');
    expect(text('note')).toContain('$49.00');
    click('confirm');
    expect(text('status')).toBe('Active');
    expect(find('change').hidden).toBe(false);
    expect(find('resume').hidden).toBe(true);
    expect(text('rows')).toBe(rows);
    expect(readBilling().cancelAtEnd).toBe(false);
  });

  it('refreshes for a save in another tab without applying a stale quote', () => {
    const dialog = mount();
    click('change');
    click('choose="business"');
    changePlan(readBilling(), 'team', 'annual');
    window.dispatchEvent(new StorageEvent('storage', { key: BILLING_KEY }));
    expect(text('period')).toContain('year');
    click('confirm');
    expect(dialog.open).toBe(true);
    expect(dialog.querySelector('[role="alert"]').textContent).toContain('another tab');
    expect(readBilling().planId).toBe('team');
    expect(readBilling().invoices).toHaveLength(15);
  });

  it('combines year and text filters, paginates results and restores focus after clearing', () => {
    mount();
    expect(text('count')).toBe('1–6 of 14 invoices');
    click('next');
    expect(text('count')).toBe('7–12 of 14 invoices');
    click('next');
    expect(find('next').disabled).toBe(true);
    click('prev');
    expect(find('next').disabled).toBe(false);
    filter('year', '2025');
    expect(text('count')).toBe('1–2 of 2 invoices');
    expect(find('prev').disabled).toBe(true);
    filter('search', 'inv-2025-011');
    expect(text('rows')).not.toContain('INV-2025-012');
    click('download');
    expect(downloadInvoice).toHaveBeenCalledWith(expect.objectContaining({ id: 'INV-2025-011' }));
    filter('search', 'missing');
    expect(find('empty').hidden).toBe(false);
    click('clear');
    expect(document.activeElement).toBe(find('search'));
    expect(text('count')).toBe('1–6 of 14 invoices');
  });

  it('opens and downloads invoices from reloadable links, preserving unrelated parameters', () => {
    const name = '<em>Studio</em>';
    saveWorkspaceSettings({ name, defaultRole: 'viewer' });
    changePlan(readBilling(), 'business', 'annual');
    mount('?source=usage');
    click('invoice');
    expect(location.search).toBe('?source=usage&invoice=INV-2026-013');
    const dialog = mount(location.search);
    expect(dialog.open).toBe(true);
    expect(text('details')).toContain(name);
    expect(find('details').querySelector('em')).toBeNull();
    expect(text('details')).toContain('$955.23');
    click('save');
    expect(downloadInvoice).toHaveBeenCalledWith(readBilling().invoices[0]);
    click('close');
    expect(location.search).toBe('?source=usage');
    expect(mount('?invoice=%22%5D').open).toBe(false);
    expect(text('notice')).toContain('unavailable');
    expect(location.search).toBe('');
  });
});
