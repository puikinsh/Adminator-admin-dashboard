import { afterEach, describe, expect, it, vi } from 'vitest';
import template from '../src/blank.html?raw';
import { initPageStarter } from '../src/assets/scripts/2026/page-starter.js';
import { createSection, DRAFT_KEY, loadDraft, saveDraft } from '../src/assets/scripts/2026/page-starter-model.js';

let root;
let dispose;
const get = selector => root.querySelector(selector);
const title = () => get('[data-starter-title]');
const cards = () => [...root.querySelectorAll('[data-section-id]')];
const add = type => get(`[data-starter-add="${type}"]`).click();
const act = (index, action) => cards()[index].querySelector(`[data-starter-action="${action}"]`).click();
const form = () => get('[data-starter-editor]');
const submit = () => form().requestSubmit();
const status = () => get('[data-starter-status]').textContent;

function mount() {
  dispose?.();
  const page = new DOMParser().parseFromString(template, 'text/html');
  root = page.querySelector('[data-page-starter]');
  document.body.replaceChildren(root);
  dispose = initPageStarter();
}

function input(field, value) {
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('dashboard page starter', () => {
  it('saves the title and all three section types and restores their content and order', () => {
    mount();
    expect(get('[data-starter-empty]').hidden).toBe(false);
    expect(title().value).toBe('Untitled dashboard');
    input(title(), 'Team overview');
    add('metric');
    expect(document.activeElement).toBe(form().elements.sectionTitle);
    expect(get('[data-starter-download]').disabled).toBe(true);
    input(form().elements.value, '24');
    submit();
    add('note');
    input(form().elements.body, '<em>Weekly review</em>\nFriday');
    submit();
    add('checklist');
    input(form().elements.items, ' Prepare agenda  \n\nSend invitations');
    submit();
    act(2, 'up');
    expect(document.activeElement.dataset.starterAction).toBe('up');
    mount();
    expect(title().value).toBe('Team overview');
    expect(status()).toBe('Draft restored.');
    expect(get('[data-starter-empty]').hidden).toBe(true);
    expect(cards().map(card => card.querySelector('.starter-section__kind').textContent)).toEqual(['Metric', 'Checklist', 'Note']);
    expect(get('.starter-section__value').textContent).toBe('24');
    expect([...get('.starter-section__list').children].map(li => li.textContent)).toEqual(['Prepare agenda', 'Send invitations']);
    expect(cards()[2].querySelector('.starter-section__detail').textContent).toBe('<em>Weekly review</em>\nFriday');
    expect(root.querySelector('em')).toBeNull();
    expect(cards()[0].querySelector('[data-starter-action="up"]').disabled).toBe(true);
    expect(cards()[2].querySelector('[data-starter-action="down"]').disabled).toBe(true);
  });

  it('cancels new or existing changes, keeps invalid fields open, and focuses the next useful control after removal', () => {
    mount();
    add('note');
    form().dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }));
    expect(cards()).toHaveLength(0);
    expect(document.activeElement).toBe(get('[data-starter-add="note"]'));
    add('note');
    input(form().elements.sectionTitle, '   ');
    submit();
    expect(form().elements.sectionTitle.validity.valid).toBe(false);
    input(form().elements.sectionTitle, 'Roadmap');
    submit();
    expect(document.activeElement.dataset.starterAction).toBe('edit');
    act(0, 'edit');
    input(form().elements.sectionTitle, 'Discard this change');
    act(0, 'cancel');
    expect(cards()[0].getAttribute('aria-label')).toBe('Roadmap');
    act(0, 'remove');
    expect(document.activeElement).toBe(get('[data-starter-add="metric"]'));
    mount();
    expect(cards()).toHaveLength(0);
    expect(get('[data-starter-empty]').hidden).toBe(false);
  });

  it('keeps new data from other tabs and reports a conflict when the same section changes during editing', () => {
    mount();
    add('metric');
    submit();
    act(0, 'edit');
    const other = loadDraft();
    other.title = 'New title in another tab';
    other.sections.push(createSection('note'));
    saveDraft(other);
    input(form().elements.value, '32');
    submit();
    expect(loadDraft().title).toBe(other.title);
    expect(cards()).toHaveLength(2);
    act(0, 'edit');
    const changed = loadDraft();
    changed.sections[0].value = '48';
    saveDraft(changed);
    input(form().elements.value, '64');
    submit();
    expect(status()).toMatch(/another tab/);
    expect(form()).not.toBeNull();
    act(0, 'cancel');
    expect(get('.starter-section__value').textContent).toBe('48');
    const revised = loadDraft();
    revised.sections.reverse();
    saveDraft(revised);
    window.dispatchEvent(new StorageEvent('storage', { key: DRAFT_KEY }));
    expect(cards()[1].contains(document.activeElement)).toBe(true);
    expect(status()).toMatch(/updated from another tab/);
  });

  it('retains the in-memory draft across edits and download when browser storage is full', () => {
    mount();
    const owner = Object.hasOwn(localStorage, 'setItem') ? localStorage : Object.getPrototypeOf(localStorage);
    vi.spyOn(owner, 'setItem').mockImplementation(() => { throw new Error('Storage full'); });
    input(title(), 'Offline review');
    add('note');
    input(form().elements.sectionTitle, 'Remember this');
    submit();
    expect(status()).toContain('Storage unavailable');
    expect(title().value).toBe('Offline review');
    expect(cards()[0].getAttribute('aria-label')).toBe('Remember this');
    const create = vi.fn().mockReturnValue('blob:page-template');
    const revoke = vi.fn();
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL = create;
      static revokeObjectURL = revoke;
    });
    vi.useFakeTimers();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      expect(this.download).toBe('page-offline-review.html');
      expect(this.href).toBe('blob:page-template');
    });
    get('[data-starter-download]').click();
    expect(click).toHaveBeenCalledOnce();
    expect(create.mock.calls[0][0].type).toBe('text/html;charset=utf-8');
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:page-template');
  });
});
