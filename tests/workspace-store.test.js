import { beforeEach, describe, expect, it, vi } from 'vitest';

let store;
let storageKey;

async function reload() {
  vi.resetModules();
  return import('../src/assets/scripts/2026/workspace-store.js');
}

beforeEach(async () => {
  store = await reload();
  storageKey = 'adminator-workspace-v1';
});

describe('workspace data', () => {
  it('starts with the directory identities, owners, pending invitations and historical activity', () => {
    const { members, settings, activity } = store.readWorkspace();
    expect(settings).toEqual({ name: 'Adminator', defaultRole: 'viewer' });
    expect(members).toHaveLength(16);
    expect(members.find(member => member.id === store.OWNER_ID)).toMatchObject({
      name: 'John Doe', email: 'john@adminator.app', status: 'active', role: 'owner',
    });
    expect(members.find(member => member.name === 'Marcus Wei').role).toBe('owner');
    expect(members.find(member => member.name === 'Yuki Tanaka').status).toBe('suspended');
    expect(members.filter(member => member.status === 'pending').map(member => member.name)).toEqual(['Paolo Vega', 'Omar Saleh']);
    expect(activity.map(event => Date.parse(event.at))).toEqual(activity.map(event => Date.parse(event.at)).toSorted((a, b) => b - a));
  });

  it('normalizes email and settings, defaults invitations to the saved role, and persists both across reloads', async () => {
    store.saveWorkspaceSettings({ name: '  Studio  ', defaultRole: 'editor' });
    const updated = store.inviteMember({ name: ' Billie Woo ', email: '  BILLIE@EXAMPLE.COM  ', department: ' Design ' });
    expect(updated.members[0]).toMatchObject({
      name: 'Billie Woo', email: 'billie@example.com', department: 'Design',
      role: 'editor', status: 'pending', lastActive: null,
    });
    expect(updated.activity.slice(0, 2).map(event => event.type)).toEqual(['invite', 'settings']);
    expect(updated.activity[0]).toMatchObject({ memberId: updated.members[0].id, actor: 'John Doe' });
    expect(updated.activity[0].message).toContain('Billie Woo');
    expect(Number.isFinite(Date.parse(updated.activity[0].at))).toBe(true);
    store = await reload();
    expect(store.readWorkspace()).toEqual(updated);
  });

  it('rejects duplicate or invalid invites and invalid settings without affecting the state', () => {
    const initial = store.readWorkspace();
    for (const email of ['sara.KIM@northwind.com', '  P.VEGA@northwind.com ', 'not an address']) {
      expect(() => store.inviteMember({ email })).toThrow();
    }
    expect(() => store.inviteMember({ email: 'a@example.com', role: 'owner' })).toThrow();
    expect(() => store.inviteMember({ email: 'a@example.com', name: 'n'.repeat(81) })).toThrow();
    expect(() => store.saveWorkspaceSettings({ name: ' ', defaultRole: 'admin' })).toThrow();
    expect(() => store.saveWorkspaceSettings({ name: 'Test', defaultRole: 'owner' })).toThrow();
    expect(store.readWorkspace()).toEqual(initial);
  });

  it('cancels a pending invitation and keeps its history distinct from a later invitation to the same email', () => {
    const first = store.inviteMember({ email: 'new@example.com' }).members[0];
    const cancelled = store.cancelInvitation(first.id);
    expect(cancelled.members.some(member => member.id === first.id)).toBe(false);
    expect(cancelled.activity[0]).toMatchObject({ type: 'cancel', memberId: first.id });
    const second = store.inviteMember({ email: first.email }).members[0];
    expect(second.id).not.toBe(first.id);
    expect(() => store.cancelInvitation(first.id)).toThrow();
    expect(store.readWorkspace().members[0]).toEqual(second);
  });

  it('preserves member identity and skips duplicate history when changing roles and access', () => {
    const initial = store.readWorkspace();
    const member = initial.members.find(item => item.name === 'Mira Doe');
    store.changeMemberRole(member.id, 'viewer');
    store.setMemberStatus(member.id, 'suspended');
    store.setMemberStatus(member.id, 'suspended');
    store.changeMemberRole(member.id, 'viewer');
    const restored = store.setMemberStatus(member.id, 'active');
    expect(restored.members.find(item => item.id === member.id)).toEqual({ ...member, role: 'viewer' });
    expect(restored.activity.slice(0, 3).map(event => event.type)).toEqual(['reactivate', 'suspend', 'role']);
    expect(restored.activity).toHaveLength(initial.activity.length + 3);
    expect(() => store.cancelInvitation(member.id)).toThrow();
    expect(() => store.setMemberStatus('USR-1038', 'active')).toThrow();
    expect(() => store.setMemberStatus(member.id, 'pending')).toThrow();
  });

  it('protects every owner and rejects attempts to grant an owner role', () => {
    const state = store.readWorkspace();
    for (const owner of state.members.filter(member => member.role === 'owner')) {
      expect(() => store.changeMemberRole(owner.id, 'viewer')).toThrow(/owner/i);
      expect(() => store.setMemberStatus(owner.id, 'suspended')).toThrow(/owner/i);
      expect(() => store.cancelInvitation(owner.id)).toThrow(/owner/i);
    }
    expect(() => store.changeMemberRole('USR-1042', 'owner')).toThrow();
    expect(store.readWorkspace()).toEqual(state);
  });

  it('publishes local and other-tab changes, including clears, until unsubscribed', () => {
    const listener = vi.fn();
    const unsubscribe = store.subscribeWorkspace(listener);
    store.changeMemberRole('USR-1040', 'viewer');
    expect(listener).toHaveBeenCalledTimes(1);
    const external = store.readWorkspace();
    external.settings.name = 'Edited elsewhere';
    localStorage.setItem(storageKey, JSON.stringify(external));
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }));
    expect(listener).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new StorageEvent('storage', { key: storageKey }));
    expect(listener).toHaveBeenLastCalledWith(external);
    expect(store.inviteMember({ email: 'new@example.com' }).settings.name).toBe('Edited elsewhere');
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(listener.mock.lastCall[0].settings.name).toBe('Adminator');
    unsubscribe();
    const calls = listener.mock.calls.length;
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(listener).toHaveBeenCalledTimes(calls);
  });

  it('reads the newest persisted state for a mutation even before a storage event arrives', () => {
    const external = store.readWorkspace();
    external.settings.defaultRole = 'admin';
    localStorage.setItem(storageKey, JSON.stringify(external));
    const updated = store.inviteMember({ email: 'new@example.com' });
    expect(updated.members[0].role).toBe('admin');
  });

  it('recovers from malformed or incomplete storage and can save the next edit', () => {
    for (const raw of ['{', 'null', '{"settings":{"name":"Hi","defaultRole":"viewer"},"members":[null],"activity":[]}']) {
      localStorage.setItem(storageKey, raw);
      expect(store.readWorkspace().members).toHaveLength(16);
      expect(store.inviteMember({ email: 'new@example.com' }).members).toHaveLength(17);
    }
  });

  it('keeps unsaved changes in memory when writes exceed quota and recovers when writes resume', () => {
    store.changeMemberRole('USR-1033', 'editor');
    const mock = vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('Quota exceeded'); });
    store.saveWorkspaceSettings({ name: 'In memory', defaultRole: 'admin' });
    expect(store.readWorkspace().settings.name).toBe('In memory');
    expect(store.inviteMember({ email: 'new@example.com' }).members[0].role).toBe('admin');
    mock.mockRestore();
    const saved = store.changeMemberRole('USR-1033', 'viewer');
    expect(JSON.parse(localStorage.getItem(storageKey))).toEqual(saved);
  });

  it('allows edits while localStorage reads and writes are blocked', () => {
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new Error('Blocked'); });
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('Blocked'); });
    store.saveWorkspaceSettings({ name: 'Private window', defaultRole: 'editor' });
    const state = store.inviteMember({ email: 'member@example.com' });
    expect(state.members[0].role).toBe('editor');
    expect(store.readWorkspace().settings.name).toBe('Private window');
  });
});
