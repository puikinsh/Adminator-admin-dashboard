import { webcrypto } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerAccount, verifyAccount } from '../src/assets/scripts/2026/auth-store.js';

const account = { name: ' Sample Owner ', workspace: ' sample-team ', email: ' Owner@Example.Test ', password: 'A sample phrase ' };
const profile = { name: 'Sample Owner', workspace: 'sample-team', email: 'owner@example.test' };

afterEach(() => vi.unstubAllGlobals());

describe('demo account storage', () => {
  it.each([
    ['name', '   '],
    ['email', 'missing-domain'],
    ['workspace', 'two--words'],
    ['password', 'short'],
  ])('reports an invalid %s before writing any account', async (field, value) => {
    await expect(registerAccount({ ...account, [field]: value })).rejects.toMatchObject({ field });
  });

  it('stores a salted verifier and returns only the normalized public profile', async () => {
    // Capture the data at the IndexedDB boundary; real transactions and unique
    // indexes are covered by the browser journeys.
    let saved;
    const store = {
      add(record) { saved = record; return { result: record.email }; },
      get(email) { return { result: saved?.email === email ? saved : undefined }; },
    };
    const database = {
      close: vi.fn(),
      transaction() {
        const transaction = { objectStore: () => store };
        queueMicrotask(() => transaction.oncomplete());
        return transaction;
      },
    };
    vi.stubGlobal('crypto', webcrypto);
    vi.stubGlobal('indexedDB', {
      open() {
        const request = { result: database };
        queueMicrotask(() => request.onsuccess());
        return request;
      },
    });

    await expect(registerAccount(account)).resolves.toEqual(profile);
    expect(Object.keys(saved).sort()).toEqual(['email', 'name', 'salt', 'verifier', 'workspace']);
    expect(saved.salt).toHaveLength(16);
    expect(saved.verifier).toHaveLength(32);
    await expect(verifyAccount(account)).resolves.toEqual(profile);
    await expect(verifyAccount({ ...account, password: account.password.trim() })).rejects.toThrow('The email or password is incorrect.');
    await expect(verifyAccount({ ...account, email: 'missing@example.test' })).rejects.toThrow('The email or password is incorrect.');
    const { salt, verifier } = saved;
    await registerAccount({ ...account, email: 'another@example.test', workspace: 'another' });
    expect(saved.salt).not.toEqual(salt);
    expect(saved.verifier).not.toEqual(verifier);
  });

  it('reports a recoverable storage error if the database is unavailable', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await expect(verifyAccount(account)).rejects.toThrow(/Check browser storage/);
  });
});
