import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import signin from '../src/signin.html?raw';
import signup from '../src/signup.html?raw';
import { initAuthForms } from '../src/assets/scripts/2026/auth-forms.js';
import { registerAccount, verifyAccount } from '../src/assets/scripts/2026/auth-store.js';
import { startSession } from '../src/assets/scripts/2026/auth-session.js';

vi.mock('../src/assets/scripts/2026/auth-store.js', () => ({ registerAccount: vi.fn(), verifyAccount: vi.fn() }));
vi.mock('../src/assets/scripts/2026/auth-session.js', () => ({ startSession: vi.fn() }));

const field = id => document.getElementById(id);
const form = () => document.querySelector('.auth-form');
const submit = () => form().requestSubmit();

function mount(page) {
  const { body } = new DOMParser().parseFromString(page, 'text/html');
  document.body.replaceWith(body);
  initAuthForms();
}

function input(id, value) {
  field(id).value = value;
  field(id).dispatchEvent(new Event('input', { bubbles: true }));
}

function fillAccount() {
  input('name', 'Alex Rivera');
  input('email', 'alex@example.com');
  input('workspace', 'rivera-studio');
  input('password', 'unique demo password');
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
});
afterEach(() => history.replaceState(null, '', '/'));

describe('local account forms', () => {
  it('explains the demo before data entry and keeps the password warning alongside validation help', () => {
    for (const page of [signup, signin]) {
      mount(page);
      const first = form().querySelector('input');
      const warning = field('demo-password-help');
      expect(document.querySelector('h1').textContent).toContain('demo');
      expect(field('demo-account-help').textContent).toContain('this browser');
      expect(first.getAttribute('aria-describedby').split(' ')).toContain('demo-account-help');
      expect(warning.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      input('password', 'short');
      submit();
      expect(warning.textContent).toBe('Never enter a password you use elsewhere.');
      expect(field('password').getAttribute('aria-describedby').split(' ')).toEqual([
        'demo-password-help', ...(page === signup ? ['password-help'] : []), 'password-error',
      ]);
    }
  });

  it('starts disabled in HTML and focuses the first invalid field, clearing errors as they are corrected', () => {
    for (const page of [signup, signin]) {
      const doc = new DOMParser().parseFromString(page, 'text/html');
      expect(doc.querySelector('fieldset').disabled).toBe(true);
      expect(doc.querySelector('input[type="password"]').name).toBe('');
    }
    mount(signup);
    input('email', 'wrong-address');
    input('workspace', 'my--studio');
    input('password', 'short');
    submit();
    expect(document.activeElement).toBe(field('name'));
    expect(form().querySelectorAll('[aria-invalid="true"]')).toHaveLength(4);
    expect(field('workspace').getAttribute('aria-describedby')).toContain('workspace-error');
    expect(field('workspace-error').hidden).toBe(false);
    fillAccount();
    expect(form().querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
    expect(field('workspace-error').hidden).toBe(true);
    expect(registerAccount).not.toHaveBeenCalled();
  });

  it('shows the current password and its actual length progress without changing the user’s input', () => {
    mount(signup);
    input('password', 'demo');
    const reveal = document.querySelector('[data-auth-reveal]');
    reveal.click();
    expect(field('password').type).toBe('text');
    expect(reveal.getAttribute('aria-label')).toBe('Hide password');
    expect(document.querySelector('progress').value).toBe(4);
    input('password', 'exactly-12ch');
    expect(field('password-help').textContent).toBe('Minimum length met.');
    reveal.click();
    expect(field('password').type).toBe('password');
    expect(field('password').value).toBe('exactly-12ch');
  });

  it('handles a duplicate workspace and prevents double submission while registration is pending', async () => {
    mount(signup);
    fillAccount();
    let fail;
    registerAccount.mockImplementation(() => new Promise((resolve, reject) => { fail = reject; }));
    submit();
    submit();
    expect(registerAccount).toHaveBeenCalledTimes(1);
    expect(form().getAttribute('aria-busy')).toBe('true');
    fail(Object.assign(new Error('Workspace already exists.'), { field: 'workspace' }));
    await vi.waitFor(() => expect(document.activeElement).toBe(field('workspace')));
    expect(field('workspace-error').textContent).toBe('Workspace already exists.');
    expect(form().querySelector('fieldset').disabled).toBe(false);
    expect(field('email').value).toBe('alex@example.com');
  });

  it('prefills the new account email once, reports failed sign-in, and supports a retry', async () => {
    history.replaceState(null, '', '/signin.html?created=1');
    sessionStorage.setItem('adminator-new-account-email', 'alex@example.com');
    mount(signin);
    expect(field('email').value).toBe('alex@example.com');
    expect(location.search).toBe('');
    expect(sessionStorage.getItem('adminator-new-account-email')).toBe(null);
    expect(document.querySelector('[data-auth-notice]').hidden).toBe(false);
    expect(field('remember').checked).toBe(false);
    input('password', 'wrong password');
    verifyAccount.mockRejectedValueOnce(new Error('The email or password is incorrect.'));
    submit();
    const status = document.querySelector('[data-auth-status]');
    await vi.waitFor(() => expect(status.textContent).toBe('The email or password is incorrect.'));
    expect(startSession).not.toHaveBeenCalled();
    const account = { name: 'Alex Rivera', email: 'alex@example.com', workspace: 'rivera-studio' };
    verifyAccount.mockResolvedValueOnce(account);
    startSession.mockImplementationOnce(() => { throw new Error('Could not save this session.'); });
    input('password', 'unique demo password');
    field('remember').click();
    submit();
    await vi.waitFor(() => expect(status.textContent).toBe('Could not save this session.'));
    expect(startSession).toHaveBeenCalledWith(account, true);
    expect(form().querySelector('fieldset').disabled).toBe(false);
  });
});
