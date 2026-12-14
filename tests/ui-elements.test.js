import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import template from '../src/ui.html?raw';
import { initUiElements } from '../src/assets/scripts/2026/ui-elements.js';

const find = selector => document.querySelector(selector);
const key = (node, value) => node.dispatchEvent(new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true }));
let dispose;

beforeEach(() => {
  const page = new DOMParser().parseFromString(template, 'text/html');
  document.body.replaceChildren(page.querySelector('[data-ui-elements]'));
  dispose = initUiElements();
});

afterEach(() => dispose());

describe('UI Elements examples', () => {
  it('associates each tab with its panel and gives each tablist one tab stop', () => {
    for (const list of document.querySelectorAll('[role="tablist"]')) {
      const tabs = [...list.querySelectorAll('[role="tab"]')];
      expect(tabs.filter(tab => tab.tabIndex === 0)).toHaveLength(1);
      for (const tab of tabs) {
        const panel = document.getElementById(tab.getAttribute('aria-controls'));
        expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
        expect(!panel.hidden).toBe(tab.getAttribute('aria-selected') === 'true');
      }
    }
  });

  it('moves focus and selection with arrows, Home and End within each tablist', () => {
    const overview = find('#project-overview');
    const billing = find('#project-billing');
    key(overview, 'ArrowLeft');
    expect(document.activeElement).toBe(billing);
    expect(billing.tabIndex).toBe(0);
    expect(find('#project-billing-panel').hidden).toBe(false);
    expect(find('#project-overview-panel').hidden).toBe(true);
    key(billing, 'ArrowRight');
    expect(document.activeElement).toBe(overview);
    key(overview, 'End');
    expect(document.activeElement).toBe(billing);
    key(billing, 'Home');
    expect(document.activeElement).toBe(overview);
    find('#period-month').click();
    expect(find('#period-month-panel').hidden).toBe(false);
    expect(find('#period-week-panel').hidden).toBe(true);
    expect(find('#project-overview-panel').hidden).toBe(false);
  });

  it('restores a deleted sample and keeps focus usable through repeated openings', () => {
    const dialog = find('dialog');
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = value => {
      if (value) dialog.returnValue = value;
      dialog.open = false;
      dialog.dispatchEvent(new Event('close'));
    };
    const trigger = find('[data-open-project-dialog]');
    const undo = find('[data-undo-project]');
    trigger.click();
    find('[data-confirm-project]').click();
    expect(find('[data-sample-project]').hidden).toBe(true);
    expect(document.activeElement).toBe(undo);
    undo.click();
    expect(find('[data-sample-project]').hidden).toBe(false);
    expect(document.activeElement).toBe(trigger);
    trigger.click();
    find('[data-cancel-project]').click();
    expect(undo.hidden).toBe(true);
    expect(document.activeElement).toBe(trigger);
    expect(find('[data-project-status]').textContent).toContain('restored');
  });

  it('dismisses alerts individually and returns focus to the first restored alert', () => {
    const [release, checks] = document.querySelectorAll('[data-dismiss-alert]');
    const restore = find('[data-restore-alerts]');
    release.click();
    expect(release.closest('.alert').hidden).toBe(true);
    expect(document.activeElement).toBe(checks);
    checks.click();
    expect(find('.alert.info').hidden).toBe(false);
    restore.click();
    expect(release.closest('.alert').hidden).toBe(false);
    expect(checks.closest('.alert').hidden).toBe(false);
    expect(restore.hidden).toBe(true);
    expect(document.activeElement).toBe(release);
  });

  it('supports focus, dismissal and tap without leaving competing tooltips open', () => {
    const [sync, shortcut] = document.querySelectorAll('.popover-demo button');
    const first = find('#hint-sync');
    const second = find('#hint-shortcut');
    sync.focus();
    expect(first.hidden).toBe(false);
    key(sync, 'Escape');
    expect(first.hidden).toBe(true);
    sync.click();
    expect(first.hidden).toBe(false);
    shortcut.click();
    expect(second.hidden).toBe(false);
    expect(first.hidden).toBe(true);
    shortcut.click();
    expect(second.hidden).toBe(true);
    sync.click();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(first.hidden).toBe(true);
  });

  it('initializes once and leaves other pages alone', () => {
    expect(find('[data-ui-elements]').dataset.ready).toBe('true');
    expect(initUiElements()).toBeUndefined();
    document.body.replaceChildren();
    expect(initUiElements()).toBeUndefined();
  });
});
