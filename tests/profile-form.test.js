import { afterEach, describe, expect, it, vi } from 'vitest';
import template from '../src/forms.html?raw';
import { initProfileForm } from '../src/assets/scripts/2026/profile-form.js';

const storageKey = 'adminator-profile-form-v1';
let dispose;
let form;
const field = name => form.elements.namedItem(name);
const status = () => form.querySelector('[data-profile-status]').textContent;
const discard = () => form.querySelector('[data-profile-discard]').click();
const save = () => form.requestSubmit();

function mount() {
  dispose?.();
  const page = new DOMParser().parseFromString(template, 'text/html');
  form = page.querySelector('[data-profile-form]');
  document.body.replaceChildren(form);
  dispose = initProfileForm();
}

function input(name, value) {
  const control = field(name);
  if (control.type === 'checkbox') control.checked = value;
  else control.value = value;
  control.dispatchEvent(new Event('input', { bubbles: true }));
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
});

describe('profile form', () => {
  it('resumes unsubmitted text, toggles and selections after reload and discards to the last saved values', () => {
    mount();
    expect(field('first').value).toBe('John');
    input('first', 'Mira');
    input('timezone', 'Asia/Tokyo');
    input('updates', false);
    expect(status()).toBe('Draft saved.');
    mount();
    expect(field('first').value).toBe('Mira');
    expect(field('timezone').value).toBe('Asia/Tokyo');
    expect(field('updates').checked).toBe(false);
    expect(status()).toBe('Draft restored.');
    save();
    expect(status()).toBe('Profile saved.');
    input('first', 'Julia');
    mount();
    discard();
    expect(status()).toBe('Draft discarded.');
    expect(document.activeElement).toBe(field('first'));
    expect(field('first').value).toBe('Mira');
    mount();
    expect(status()).toBe('Profile saved.');
    expect(field('first').value).toBe('Mira');
    expect(field('updates').checked).toBe(false);
    expect(form.querySelector('[data-profile-discard]').disabled).toBe(true);
  });

  it('focuses the first invalid field, associates each error and allows the corrected draft to save', () => {
    mount();
    input('first', '   ');
    input('email', 'not-an-email');
    input('website', 'ftp://example.com');
    save();
    expect(document.activeElement).toBe(field('first'));
    expect(field('first').getAttribute('aria-invalid')).toBe('true');
    const emailError = document.getElementById(field('email').getAttribute('aria-describedby'));
    expect(emailError.hidden).toBe(false);
    expect(emailError.textContent).toContain('valid email');
    expect(document.getElementById('url-error').textContent).toContain('https://');
    expect(JSON.parse(localStorage.getItem(storageKey)).saved).toBeNull();
    input('first', ' Mira ');
    expect(field('first').hasAttribute('aria-invalid')).toBe(false);
    input('email', 'mira@example.com');
    input('website', 'https://example.com/work');
    save();
    mount();
    expect(field('first').value).toBe('Mira');
    expect(field('email').value).toBe('mira@example.com');
    expect(field('website').value).toBe('https://example.com/work');
  });

  it('discards an invalid draft back to the sample and clears the error messages', () => {
    mount();
    input('bio', 'a'.repeat(281));
    save();
    expect(document.activeElement).toBe(field('bio'));
    expect(document.querySelector('[data-bio-count]').textContent).toBe('281 of 280 characters');
    discard();
    expect(field('bio').hasAttribute('aria-invalid')).toBe(false);
    mount();
    expect(status()).toBe('Sample profile.');
    expect(field('bio').value).toMatch(/Engineering/);
  });

  it('keeps unsaved input visible when storage fails and permits a retry', () => {
    mount();
    const owner = Object.hasOwn(window.localStorage, 'setItem') ? window.localStorage : Object.getPrototypeOf(window.localStorage);
    vi.spyOn(owner, 'setItem').mockImplementationOnce(() => { throw new Error('Storage full'); });
    input('first', 'Sara');
    expect(status()).toContain('could not be saved');
    expect(localStorage.getItem(storageKey)).toBeNull();
    expect(field('first').value).toBe('Sara');
    save();
    mount();
    expect(status()).toBe('Profile saved.');
    expect(field('first').value).toBe('Sara');
  });

  it('prevents a stale save or discard from overwriting edits in another tab', () => {
    mount();
    input('first', 'Leo');
    const other = JSON.parse(localStorage.getItem(storageKey));
    other.draft.first = 'Sara';
    localStorage.setItem(storageKey, JSON.stringify(other));
    save();
    expect(field('first').value).toBe('Leo');
    expect(status()).toContain('Another tab');
    expect(form.querySelector('[data-profile-discard]').disabled).toBe(true);
    form.querySelector('[data-profile-reload]').click();
    expect(field('first').value).toBe('Sara');
    expect(status()).toBe('Draft restored.');
    expect(document.activeElement).toBe(field('first'));
  });

  it('recovers safely from malformed local records and preserves unrelated data', () => {
    localStorage.setItem(storageKey, 'invalid');
    localStorage.setItem('adminator-workspace-v1', '{"untouched":true}');
    mount();
    expect(field('first').value).toBe('John');
    expect(status()).toContain('Could not load');
    input('first', 'Jane');
    save();
    mount();
    expect(field('first').value).toBe('Jane');
    expect(localStorage.getItem('adminator-workspace-v1')).toBe('{"untouched":true}');
  });
});
