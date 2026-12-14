import { describe, expect, it, vi } from 'vitest';
import { invoiceHtml } from '../src/assets/scripts/2026/billing-invoice.js';
import {
  AS_OF, BILLING_KEY, changePlan, changeQuote, dateLabel, getPlanSnapshot, money,
  planBlocker, planPrice, readBilling, readUsage, setCancellation,
} from '../src/assets/scripts/2026/billing-store.js';
import { getUsageReport } from '../src/assets/scripts/2026/usage-model.js';
import { inviteMember, saveWorkspaceSettings, setMemberStatus } from '../src/assets/scripts/2026/workspace-store.js';

describe('workspace subscription', () => {
  it('starts on Team with recent monthly bills and uses UTC billing dates', () => {
    const initial = readBilling();
    expect(initial).toMatchObject({
      planId: 'team', cycle: 'monthly', renewal: '2027-01-01', balanceCents: 0, cancelAtEnd: false,
    });
    expect(initial.invoices).toHaveLength(14);
    expect(initial.invoices[0]).toMatchObject({ id: 'INV-2026-012', date: '2026-12-01', amountCents: 4900 });
    expect(initial.invoices.at(-1)).toMatchObject({ id: 'INV-2025-011', date: '2025-11-01' });
    expect(dateLabel(AS_OF)).toBe('Dec 10, 2026');
    expect(money(planPrice('team', 'annual'))).toBe('$490.00');
    expect(localStorage.getItem(BILLING_KEY)).toBeNull();
  });

  it('counts active members only and rechecks limits when a change is confirmed', () => {
    const initial = readBilling();
    inviteMember({ email: 'new@example.org' });
    expect(readUsage()).toEqual({ seats: 13, requests: getUsageReport({ period: 'month' }).totals.requests });
    expect(planBlocker('starter')).toMatch(/10/);
    expect(planBlocker('team', { seats: 20, requests: 50001 })).toMatch(/AI requests/);
    for (const id of ['USR-1042', 'USR-1041', 'USR-1040']) setMemberStatus(id, 'suspended');
    expect(planBlocker('starter')).toBe('');
    setMemberStatus('USR-1040', 'active');
    expect(() => changePlan(initial, 'starter', 'annual')).toThrow(/active members/);
    setMemberStatus('USR-1040', 'suspended');
    changePlan(initial, 'starter', 'monthly');
    expect(getPlanSnapshot()).toMatchObject({ seats: 10, plan: { id: 'starter', seats: 10 } });
  });

  it('credits 22 unused days of a 31-day period and persists the exact annual quote', async () => {
    const initial = readBilling();
    expect(changeQuote(initial, 'business', 'annual')).toEqual({
      priceCents: 99000, creditCents: 3477, totalCents: 95523, balanceCents: 0, renewal: '2027-12-10',
    });
    const updated = changePlan(initial, 'business', 'annual');
    expect(updated.invoices[0]).toMatchObject({
      id: 'INV-2026-013', date: AS_OF, planId: 'business', cycle: 'annual', status: 'paid',
      amountCents: 95523, creditCents: 3477, renewal: '2027-12-10',
    });
    expect(updated.invoices.slice(1)).toEqual(initial.invoices);
    vi.resetModules();
    const reloaded = await import('../src/assets/scripts/2026/billing-store.js');
    expect(reloaded.readBilling()).toEqual(updated);
    expect(reloaded.getPlanSnapshot().plan.id).toBe('business');
  });

  it('carries excess credit forward without charging twice for same-day switches', () => {
    const yearly = changePlan(readBilling(), 'business', 'annual');
    const monthly = changePlan(yearly, 'team', 'monthly');
    expect(monthly).toMatchObject({ balanceCents: 94100, renewal: '2027-01-10' });
    expect(monthly.invoices[0]).toMatchObject({ id: 'INV-2026-014', amountCents: 0, creditCents: 99000 });
    const restored = changePlan(monthly, 'business', 'annual');
    expect(restored.invoices[0]).toMatchObject({ amountCents: 0, creditCents: 99000, balanceCents: 0 });
    expect(readBilling().invoices.slice(0, 3).map(item => item.amountCents)).toEqual([0, 0, 95523]);
  });

  it('schedules and resumes cancellation without changing invoices, credits or access', () => {
    const yearly = changePlan(readBilling(), 'team', 'annual');
    const active = changePlan(yearly, 'team', 'monthly');
    const ending = setCancellation(active, true);
    expect(readBilling()).toEqual({ ...active, revision: active.revision + 1, cancelAtEnd: true });
    expect(getPlanSnapshot().plan.id).toBe('team');
    expect(() => changePlan(ending, 'business', 'annual')).toThrow(/Resume/);
    expect(() => setCancellation(ending, true)).toThrow();
    setCancellation(ending, false);
    expect(readBilling()).toEqual({ ...active, revision: active.revision + 2 });
  });

  it('rejects stale changes and invalid selections without replacing the latest bill', () => {
    const initial = readBilling();
    const updated = changePlan(initial, 'team', 'annual');
    expect(() => setCancellation(initial, true)).toThrow(/changed/);
    expect(() => changePlan(initial, 'business', 'monthly')).toThrow(/changed/);
    expect(() => changePlan(updated, 'missing', 'monthly')).toThrow();
    expect(() => changePlan(updated, 'team', 'weekly')).toThrow();
    expect(() => changePlan(updated, 'team', 'annual')).toThrow(/current/);
    expect(readBilling()).toEqual(updated);
  });

  it('recovers from invalid records and computes charges independently of stored amounts', () => {
    const initial = readBilling();
    localStorage.setItem(BILLING_KEY, '{');
    expect(readBilling()).toEqual(initial);
    const record = { revision: 1, cancelAtEnd: false, changes: [null] };
    localStorage.setItem(BILLING_KEY, JSON.stringify(record));
    expect(readBilling()).toEqual(initial);
    record.changes[0] = { planId: 'business', cycle: 'monthly', workspace: 'Studio', amountCents: -5 };
    localStorage.setItem(BILLING_KEY, JSON.stringify(record));
    expect(readBilling().invoices[0].amountCents).toBe(6423);
  });

  it.each(['getItem', 'setItem'])('reports denied storage access (%s) and keeps existing invoices', method => {
    const active = changePlan(readBilling(), 'business', 'monthly');
    const owner = Object.hasOwn(localStorage, method) ? localStorage : Object.getPrototypeOf(localStorage);
    const denied = vi.spyOn(owner, method).mockImplementation(() => { throw new Error('Denied'); });
    expect(() => setCancellation(readBilling(), true)).toThrow(/storage/);
    denied.mockRestore();
    expect(readBilling()).toEqual(active);
  });
});

describe('printable invoice', () => {
  it('records the workspace at issue time and treats its name as text in the standalone file', () => {
    const name = 'Studio & </dd><img src=x onerror=alert(1)>';
    saveWorkspaceSettings({ name, defaultRole: 'viewer' });
    changePlan(readBilling(), 'business', 'annual');
    saveWorkspaceSettings({ name: 'Renamed', defaultRole: 'viewer' });
    const [current, previous] = readBilling().invoices;
    expect(previous.workspace).toBe('Adminator');
    const file = new DOMParser().parseFromString(invoiceHtml(current), 'text/html');
    expect(file.title).toBe('Invoice INV-2026-013');
    expect(file.querySelector('dd').textContent).toBe(name);
    expect(file.querySelector('img, script, link, iframe')).toBeNull();
    expect(file.body.textContent).toContain('−$34.77');
    expect(file.body.textContent).toContain('$955.23');
  });

  it('itemizes only the credit applied to this period and the remaining credit', () => {
    const yearly = changePlan(readBilling(), 'business', 'annual');
    const monthly = changePlan(yearly, 'team', 'monthly');
    const html = invoiceHtml(monthly.invoices[0]);
    expect(html).toContain('−$49.00');
    expect(html).toContain('$941.00');
    expect(html).toContain('$0.00');
  });
});
