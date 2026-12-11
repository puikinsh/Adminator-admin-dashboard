import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { endSession, getSession, SESSION_KEY, startSession } from '../src/assets/scripts/2026/auth-session.js';

const ada = { name: 'Ada Example', email: 'ada@example.test', workspace: 'ada-demo' };
const grace = { name: 'Grace Example', email: 'grace@example.test', workspace: 'grace-demo' };
const thirtyDays = 30 * 24 * 60 * 60 * 1000;

beforeEach(() => {
  sessionStorage.clear();
});
afterEach(() => vi.useRealTimers());

describe('demo sessions', () => {
  it('keeps only the public account details in the current tab by default', () => {
    startSession({ ...ada, password: 'example input', verifier: [1, 2, 3] });
    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY))).toEqual({ ...ada, expiresAt: null });
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(getSession()).toEqual(ada);
  });

  it('switches between a tab session and a remembered session, and signs out', () => {
    startSession(ada);
    startSession(grace, true);
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
    expect(getSession()).toEqual(grace);
    startSession(ada);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(getSession()).toEqual(ada);
    localStorage.setItem('unrelated-template-data', 'preserved');
    endSession();
    expect(getSession()).toBeNull();
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
    expect(localStorage.getItem('unrelated-template-data')).toBe('preserved');
  });

  it('preserves the previous session when a browser storage write fails during sign-in', () => {
    startSession(ada, true);
    const owner = Object.hasOwn(sessionStorage, 'setItem') ? sessionStorage : Object.getPrototypeOf(sessionStorage);
    vi.spyOn(owner, 'setItem').mockImplementation(() => { throw new Error('Storage full'); });
    expect(() => startSession(grace)).toThrow(/save the demo session/);
    expect(getSession()).toEqual(ada);
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('rolls back a newly written session if the old mode cannot be cleared', () => {
    startSession(ada, true);
    const owner = Object.hasOwn(localStorage, 'removeItem') ? localStorage : Object.getPrototypeOf(localStorage);
    const removeItem = owner.removeItem;
    vi.spyOn(owner, 'removeItem').mockImplementation(function (key) {
      if (this === localStorage) throw new Error('Access denied');
      return removeItem.call(this, key);
    });
    expect(() => startSession(grace)).toThrow(/save the demo session/);
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
    expect(getSession()).toEqual(ada);
    expect(() => endSession()).toThrow(/end the demo session/);
  });

  it('expires a remembered session exactly 30 days after sign-in', () => {
    const start = new Date('2026-04-04T10:00:00Z').getTime();
    vi.useFakeTimers();
    vi.setSystemTime(start);
    startSession(ada, true);
    expect(JSON.parse(localStorage.getItem(SESSION_KEY)).expiresAt).toBe(start + thirtyDays);
    vi.setSystemTime(start + thirtyDays - 1);
    expect(getSession()).toEqual(ada);
    vi.setSystemTime(start + thirtyDays);
    expect(getSession()).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('ignores malformed sessions and falls back to a valid remembered account', () => {
    startSession(ada, true);
    sessionStorage.setItem(SESSION_KEY, '{');
    expect(getSession()).toEqual(ada);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ ...ada, expiresAt: null }));
    expect(getSession()).toBeNull();
    expect(() => startSession({ ...ada, workspace: 'bad slug' })).toThrow(/account/);
  });
});
