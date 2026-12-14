import { beforeEach, describe, expect, it, vi } from 'vitest';
import template from '../src/index.html?raw';
import { initDashboardLayout, pairedWidgets, readLayouts } from '../src/assets/scripts/2026/dashboard-layout.js';
import { openLayoutEditor } from '../src/assets/scripts/2026/dashboard-editor.js';
import { renderExtras } from '../src/assets/scripts/2026/dashboard-extras.js';
import { prepareDraft, sendDraft, markRead, setArchived } from '../src/assets/scripts/2026/mail-store.js';
import { saveBudget } from '../src/assets/scripts/2026/usage-model.js';

const key = 'adminator-dashboard-layouts-v1';
const items = ['monthly', 'tasks'].map(id => ({ id, half: true }));
const layout = { name: 'Today', items };
const overview = { name: 'Overview', items: [{ id: 'metrics', half: false }] };
const state = { active: layout.name, layouts: [overview, layout] };
const find = selector => document.querySelector(selector);
const save = () => find('.layout-editor [type="submit"]').click();

function editor() {
  const options = {
    layout, defaults: overview.items, canDelete: true,
    getState: vi.fn(() => state), save: vi.fn(),
  };
  openLayoutEditor(options);
  return options;
}

describe('dashboard layouts', () => {
  beforeEach(() => {
    document.body.innerHTML = new DOMParser().parseFromString(template, 'text/html').body.innerHTML;
  });

  it('discards unknown, duplicate or empty entries without dropping other valid layouts', () => {
    const ids = new Set(['monthly', 'tasks']);
    localStorage.setItem(key, JSON.stringify({
      active: 'Gone',
      layouts: [null, { name: 'Gone', items: [null, { id: 'retired' }] },
        { ...layout, items: [...items, items[0], {}] }, { ...layout, name: 'today' }],
    }));
    expect(readLayouts(ids, items)).toEqual({ active: 'Today', layouts: [layout] });
    localStorage.setItem(key, '{');
    expect(readLayouts(ids, items).layouts).toEqual([{ name: 'Overview', items }]);
  });

  it('pairs consecutive half widths and fills single rows in reading order', () => {
    const order = [...items, { id: 'a', half: true }, { id: 'b', half: false }, { id: 'c', half: true }];
    expect([...pairedWidgets(order)]).toEqual(['monthly', 'tasks']);
  });

  it('switches layouts without replacing existing widget nodes and reports unavailable storage', () => {
    localStorage.setItem(key, JSON.stringify(state));
    const tasks = find('#tasks');
    initDashboardLayout(find('main'));
    const selector = find('[data-layout-switch]');
    expect(selector.value).toBe('Today');
    expect(find('[data-widget-grid]').firstElementChild.id).toBe('monthly-stats');
    expect(tasks.hidden).toBe(false);
    const owner = Object.hasOwn(localStorage, 'setItem') ? localStorage : Object.getPrototypeOf(localStorage);
    vi.spyOn(owner, 'setItem').mockImplementation(() => { throw new Error('Storage unavailable'); });
    selector.value = 'Overview';
    selector.dispatchEvent(new Event('change'));
    expect(find('#tasks')).toBe(tasks);
    expect(tasks.hidden).toBe(true);
    expect(find('[data-layout-notice]').textContent).toContain('Storage unavailable');
    expect(JSON.parse(localStorage.getItem(key))).toEqual(state);
  });

  it('refreshes optional widgets from the same mail and budget data as their pages', () => {
    const budget = find('[data-widget="budget"]');
    const inbox = find('[data-widget="inbox"]');
    budget.hidden = inbox.hidden = false;
    saveBudget('310');
    const draft = prepareDraft({ reply: 'dependencies' });
    sendDraft({ ...draft, body: 'Thanks!' });
    markRead('dependencies', false);
    renderExtras(budget, inbox);
    expect(budget.textContent).toContain('$310.00');
    expect(inbox.querySelector('[data-unread-list] a').textContent).toContain('Leo Reyes');
    setArchived('dependencies', true);
    renderExtras(budget, inbox);
    expect(inbox.textContent).not.toContain('Dependency bump');
  });
});

describe('layout editor', () => {
  beforeEach(() => {
    const create = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(tag => {
      const element = create(tag);
      if (tag === 'dialog') {
        element.showModal = () => { element.open = true; };
        element.close = () => element.dispatchEvent(new Event('close'));
      }
      return element;
    });
  });

  it('cancels without mutating the active layout', () => {
    const options = editor();
    const width = find('[data-action="width"]');
    width.value = 'full';
    width.dispatchEvent(new Event('change', { bubbles: true }));
    find('[data-action="down"]').click();
    find('[data-cancel]').click();
    expect(options.save).not.toHaveBeenCalled();
    expect(layout.items[0]).toEqual({ id: 'monthly', half: true });
  });

  it('rejects duplicate names and empty layouts, and restores defaults only on save', () => {
    const options = editor();
    find('[data-copy]').click();
    find('[data-name]').value = ' overview ';
    save();
    expect(find('[role="alert"]').textContent).toContain('already exists');
    find('[data-name]').value = 'Sales';
    find('[data-action="remove"]').click();
    find('[data-action="remove"]').click();
    expect(find('[type="submit"]').disabled).toBe(true);
    find('[data-reset]').click();
    expect(options.save).not.toHaveBeenCalled();
    save();
    expect(options.save).toHaveBeenCalledWith({ active: 'Sales', layouts: [...state.layouts, { ...overview, name: 'Sales' }] });
  });

  it('blocks stale edits and deletion of a layout changed in another tab', () => {
    const options = editor();
    options.getState.mockReturnValue({ ...state, layouts: [overview, { ...layout, items: overview.items }] });
    save();
    expect(find('[role="alert"]').textContent).toContain('another tab');
    find('[data-delete]').click();
    find('[data-confirm]').click();
    expect(options.save).not.toHaveBeenCalled();
    expect(find('[role="alert"]').textContent).toContain('another tab');
  });
});
