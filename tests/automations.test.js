import { afterEach, describe, expect, it, vi } from 'vitest';
import template from '../src/automations.html?raw';
import { initAutomations } from '../src/assets/scripts/2026/automations.js';
import {
  acknowledgeFlag, AUTOMATIONS_KEY, readAutomations, runRules, saveRule, setRuleEnabled,
} from '../src/assets/scripts/2026/automation-store.js';
import { saveBudget } from '../src/assets/scripts/2026/usage-model.js';

const find = selector => document.querySelector(selector);
let dispose;

function mount() {
  const page = new DOMParser().parseFromString(template, 'text/html');
  document.body.replaceChildren(page.querySelector('[data-automations-page]'));
  dispose = initAutomations();
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
});

describe('Automation rules', () => {
  it('evaluates the monthly snapshot with both triggered and below-threshold results', async () => {
    const state = await runRules();
    expect(state.runs[0].asOf).toBe('2026-12-10');
    expect(state.runs[0].checks.map(check => check.triggered)).toEqual([true, false]);
    expect(state.runs[0].checks[0].value).toBeCloseTo(81.42);
    expect(state.runs[0].checks[1].value).toBe(34892);
    expect(state.flags).toHaveLength(1);
    expect(readAutomations()).toEqual(state);
  });

  it('records each run while raising a single flag for a matching condition on the same snapshot', async () => {
    const first = await runRules();
    const id = first.flags[0].id;
    const second = await runRules();
    expect(second.flags).toHaveLength(1);
    expect(second.runs).toHaveLength(2);
    const reviewed = await acknowledgeFlag(id);
    expect(Number.isFinite(Date.parse(reviewed.flags[0].acknowledgedAt))).toBe(true);
    const repeated = await runRules();
    expect(repeated.flags).toEqual(reviewed.flags);
    expect(repeated.runs).toHaveLength(3);
  });

  it('preserves historical thresholds and names after a rule edit, and observes budget changes', async () => {
    await runRules();
    await saveRule({ id: 'budget-watch', metric: 'budget', threshold: 100, name: 'Monthly cap' });
    saveBudget('203.56');
    const before = await runRules();
    expect(before.runs[0].checks[0].triggered).toBe(false);
    saveBudget('203.55');
    const after = await runRules();
    expect(after.runs[0].checks[0]).toMatchObject({ name: 'Monthly cap', triggered: true, threshold: 100 });
    expect(after.runs[2].checks[0]).toMatchObject({ name: 'Budget watch', triggered: true, threshold: 75 });
    expect(after.flags).toHaveLength(2);
  });

  it('skips paused rules and keeps the history intact if none can run', async () => {
    await setRuleEnabled('budget-watch', false);
    await runRules();
    await setRuleEnabled('request-volume', false);
    await expect(runRules()).rejects.toThrow('Enable a rule');
    expect(readAutomations().runs).toHaveLength(1);
    expect(readAutomations().runs[0].checks.map(check => check.name)).toEqual(['Request volume']);
    await setRuleEnabled('request-volume', true);
    expect((await runRules()).runs).toHaveLength(2);
  });

  it('rejects invalid rules and recovers from malformed saved state', async () => {
    localStorage.setItem(AUTOMATIONS_KEY, '{bad');
    expect(readAutomations().rules).toHaveLength(2);
    for (const threshold of [-1, 0, 0.1, Infinity, NaN]) {
      await expect(saveRule({ name: 'Usage', metric: 'budget', threshold })).rejects.toThrow('threshold');
    }
    await expect(saveRule({ name: '   ', metric: 'budget', threshold: 10 })).rejects.toThrow('name');
    await expect(saveRule({ name: 'Usage', metric: 'unknown', threshold: 10 })).rejects.toThrow('metric');
    await expect(saveRule({ id: 'absent', name: 'Usage', metric: 'budget', threshold: 10 })).rejects.toThrow('available');
    expect(readAutomations().rules).toHaveLength(2);
  });

  it('retains the page session if the browser blocks storage', async () => {
    await runRules();
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('Storage disabled'); });
    await runRules();
    expect(readAutomations().runs).toHaveLength(2);
  });
});

describe('Automations page', () => {
  it('guards the mount point and shows the initial sample', () => {
    expect(initAutomations()).toBeUndefined();
    mount();
    expect(find('[data-budget-reading]').textContent).toBe('81.42%');
    expect(find('[data-requests-reading]').textContent).toBe('34,892');
    expect(find('[data-run-history]').textContent).toContain('No runs yet');
  });

  it('saves literal rule names, cancels edits with Escape, and restores focus after storage events', async () => {
    mount();
    find('[data-new-rule]').click();
    const fields = find('[data-rule-form]').elements;
    expect(document.activeElement).toBe(fields.ruleName);
    fields.ruleName.value = '<b>Review</b>';
    fields.metric.value = 'requests';
    fields.threshold.value = '12';
    find('[data-rule-form] button[type="submit"]').click();
    await vi.waitFor(() => expect(find('[data-rule-form]').hidden).toBe(true));
    expect(find('[data-rule-id="rule-3"] h3').textContent).toBe('<b>Review</b>');
    expect(find('[data-rule-id="rule-3"] h3 b')).toBeNull();
    find('[data-rule-id="rule-3"] [data-action="edit"]').click();
    fields.ruleName.value = 'unsaved';
    fields.ruleName.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.activeElement.dataset.action).toBe('edit');
    await setRuleEnabled('request-volume', false);
    window.dispatchEvent(new StorageEvent('storage', { key: AUTOMATIONS_KEY }));
    expect(document.activeElement.dataset.id).toBe('rule-3');
    expect(find('[data-rule-id="rule-3"] h3').textContent).toBe('<b>Review</b>');
  });

  it('shows exact-threshold flags and keeps the acknowledgment in the latest run after remounting', async () => {
    saveBudget('203.55');
    await saveRule({ id: 'budget-watch', name: 'Budget watch', metric: 'budget', threshold: 100 });
    mount();
    find('[data-run-rules]').click();
    await vi.waitFor(() => expect(find('[data-review-queue]').textContent).toContain('Measured 100%'));
    find('[data-action="acknowledge"]').click();
    await vi.waitFor(() => expect(find('[data-review-queue]').textContent).toContain('All flags acknowledged'));
    expect(find('[data-run-history]').textContent).toContain('Flag acknowledged');
    dispose();
    mount();
    expect(find('[data-run-history] details').open).toBe(true);
    expect(find('[data-run-history] .au-reviewed time').dateTime).toBe(readAutomations().flags[0].acknowledgedAt);
  });
});
