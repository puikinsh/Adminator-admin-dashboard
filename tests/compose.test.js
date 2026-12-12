import { afterEach, describe, expect, it, vi } from 'vitest';
import template from '../src/compose.html?raw';
import { initCompose } from '../src/assets/scripts/2026/compose.js';
import { discardDraft, listMail, prepareDraft, readMail, saveDraft } from '../src/assets/scripts/2026/mail-store.js';

const find = name => document.querySelector(`[data-compose-${name}]`);
const navigate = vi.fn();
let dispose;

function mount(query = '') {
  dispose?.();
  history.replaceState(null, '', `/compose.html${query}`);
  const page = new DOMParser().parseFromString(template, 'text/html');
  document.body.replaceChildren(page.querySelector('[data-compose-page]'));
  dispose = initCompose(navigate);
}

function input(name, value) {
  const field = find('form').elements[name];
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

function submit() {
  find('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
  navigate.mockClear();
});

describe('Compose', () => {
  it('keeps form controls out of the document until the saved draft can be restored', () => {
    const page = new DOMParser().parseFromString(template, 'text/html');
    expect(page.querySelector('[data-compose-form]')).toBeNull();
    expect(page.querySelector('[data-compose-loading]').hidden).toBe(false);
    mount('?reply=dependencies');
    expect(find('loading').hidden).toBe(true);
    expect(find('reply-headers').hidden).toBe(false);
    expect(find('reply-subject').textContent).toBe(find('form').elements.subject.value);
    expect(find('subject-field').hidden).toBe(true);
    expect(find('form').hidden).toBe(false);
  });

  it('initializes only on its own page and handles an unavailable mail link', () => {
    expect(initCompose()).toBeUndefined();
    mount('?reply=missing-thread');
    expect(find('form').hidden).toBe(true);
    expect(find('error').textContent).toMatch(/could not be found/i);
    expect(find('back').getAttribute('href')).toBe('email.html');
    expect(readMail().drafts).toHaveLength(0);
  });

  it('persists immediately when typing, then resumes from either the reply link or the draft URL', () => {
    mount('?reply=launch');
    expect(find('form').elements.to.value).toBe('sara.kim@northwind.com');
    expect(find('form').elements.to.readOnly).toBe(true);
    expect(find('quote').textContent).toContain('launch');
    input('body', 'See my notes tomorrow.');
    const savedQuery = location.search;
    expect(new URLSearchParams(savedQuery).get('draft')).toBeTruthy();
    expect(readMail().drafts[0].body).toBe('See my notes tomorrow.');
    mount('?reply=launch');
    expect(find('form').elements.body.value).toBe('See my notes tomorrow.');
    expect(location.search).toBe(savedQuery);
    find('close').click();
    expect(navigate).toHaveBeenLastCalledWith('email.html?folder=inbox&thread=launch');
    mount(savedQuery);
    expect(find('form').elements.body.value).toBe('See my notes tomorrow.');
  });

  it('preserves search and unread filters when leaving a reply after reload', () => {
    mount('?reply=invoice&folder=inbox&q=Finance&unread=1');
    input('body', 'Check totals');
    mount(location.search);
    const target = 'email.html?folder=inbox&thread=invoice&q=Finance&unread=1';
    expect(find('back').getAttribute('href')).toBe(target);
    find('close').click();
    expect(navigate).toHaveBeenLastCalledWith(target);
    mount(location.search);
    submit();
    expect(navigate).toHaveBeenLastCalledWith('email.html?folder=sent&thread=invoice');
  });

  it('sends once, consumes the draft, and refuses to revive a cached editor after delivery', () => {
    mount('?reply=launch');
    input('body', 'Approved.');
    submit();
    submit();
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('email.html?folder=sent&thread=launch');
    expect(listMail(readMail(), 'sent')[0].preview).toBe('Approved.');
    expect(readMail().drafts).toHaveLength(0);
    const show = new Event('pageshow');
    Object.defineProperty(show, 'persisted', { value: true });
    window.dispatchEvent(show);
    expect(find('form').hidden).toBe(true);
    expect(find('recover').getAttribute('href')).toBe('email.html?folder=sent');
    expect(find('error').textContent).toMatch(/no longer available/i);
  });

  it('validates new mail, saves incomplete drafts, and sends to multiple addresses', () => {
    mount();
    input('subject', 'Quarterly update');
    find('close').click();
    expect(navigate).toHaveBeenLastCalledWith('email.html?folder=drafts');
    mount(location.search);
    submit();
    expect(navigate).toHaveBeenCalledTimes(1);
    input('to', 'a@example.com, b@example.com');
    input('body', 'Here is the update.');
    submit();
    expect(navigate.mock.lastCall[0]).toMatch(/^email\.html\?folder=sent&thread=t-/);
    expect(readMail().drafts).toHaveLength(0);
  });

  it('returns a reply draft for a sent-only conversation to its thread in Sent', () => {
    mount();
    input('to', 'a@example.com');
    input('subject', 'New project');
    input('body', 'Following up.');
    submit();
    const id = new URL(navigate.mock.lastCall[0], location.href).searchParams.get('thread');
    mount(`?reply=${id}`);
    input('body', 'One more detail.');
    mount(location.search);
    find('close').click();
    expect(navigate).toHaveBeenLastCalledWith(`email.html?folder=sent&thread=${id}`);
  });

  it('requires confirmation to discard and retains a draft when returning to edit', () => {
    mount();
    input('body', 'Temporary notes');
    find('discard').click();
    expect(document.activeElement).toBe(find('keep'));
    find('keep').click();
    expect(find('confirm').hidden).toBe(true);
    expect(readMail().drafts).toHaveLength(1);
    find('discard').click();
    find('delete').click();
    expect(navigate).toHaveBeenCalledWith('email.html?folder=drafts');
    expect(readMail().drafts).toHaveLength(0);
  });

  it('keeps unsaved input available and lets the user retry a failed write', () => {
    mount();
    const storage = window.localStorage;
    const owner = Object.hasOwn(storage, 'setItem') ? storage : Object.getPrototypeOf(storage);
    const denied = vi.spyOn(owner, 'setItem').mockImplementation(() => { throw new Error('Quota'); });
    input('body', 'My unsaved text');
    expect(find('error').textContent).toMatch(/storage/i);
    expect(find('status').textContent).toBe('');
    find('close').click();
    expect(navigate).not.toHaveBeenCalled();
    expect(find('form').elements.body.value).toBe('My unsaved text');
    denied.mockRestore();
    find('close').click();
    expect(readMail().drafts[0].body).toBe('My unsaved text');
    expect(navigate).toHaveBeenCalledWith('email.html?folder=drafts');
  });

  it('revalidates a persisted draft edited or removed on another tab', () => {
    mount('?reply=invoice');
    input('body', 'Draft one');
    const remote = saveDraft({ ...prepareDraft({ reply: 'invoice' }), body: 'Draft two' });
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(find('form').elements.body.value).toBe('Draft two');
    discardDraft(remote);
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(find('form').hidden).toBe(true);
    expect(readMail().drafts).toHaveLength(0);
  });
});
