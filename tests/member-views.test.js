import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountMemberDirectory } from '../src/assets/scripts/2026/member-directory.js';
import { readView, viewQuery } from '../src/assets/scripts/2026/member-views.js';
import {
  changeMemberRole, changeMemberRoles, OWNER_ID, readWorkspace, subscribeWorkspace,
} from '../src/assets/scripts/2026/workspace-store.js';

describe('member table views', () => {
  let directory;
  const find = selector => document.querySelector(selector);
  const names = () => [...document.querySelectorAll('tbody strong')].map(item => item.textContent);

  function mount(query = '') {
    directory?.destroy();
    history.replaceState(null, '', `/datatable.html${query}`);
    document.body.innerHTML = '<div data-directory-demo></div>';
    directory = mountMemberDirectory(find('[data-directory-demo]'));
  }

  function update(selector, value) {
    const field = find(selector);
    field.value = value;
    field.dispatchEvent(new Event(field.type === 'search' ? 'input' : 'change', { bubbles: true }));
  }

  function save(name) {
    find('[data-save-view]').click();
    update('[name=view]', name);
    find('dialog [type=submit]').click();
  }

  beforeEach(() => {
    mount();
  });

  afterEach(() => {
    directory.destroy();
    history.replaceState(null, '', '/');
    vi.unstubAllGlobals();
  });

  it('switches presets, starts at page one and resets selections between views', () => {
    find('[data-next]').click();
    find('[data-all]').click();
    update('[data-view-picker]', 'Pending invitations');
    expect(names()).toEqual(['Omar Saleh', 'Paolo Vega']);
    expect(find('[data-selected-count]').textContent).toBe('0 selected');
    expect(find('[data-prev]').disabled).toBe(true);
    update('[data-view-picker]', 'Active admins');
    expect(names()).toContain('Sara Kim');
    expect(location.search).toBe('?role=admin&status=active');
    expect(find('[data-delete-view]').hidden).toBe(true);
    update('[data-view-picker]', 'All members');
    expect(location.search).toBe('');
    expect(names()).toHaveLength(10);
  });

  it('saves, reloads and shares the search, filters, ordering, columns and page size without private view names or row selections', () => {
    update('[type=search]', 'northwind.com');
    update('[data-role]', 'editor');
    update('[data-status]', 'active');
    update('[data-limit]', '25');
    find('[data-sort=name]').click();
    find('[data-columns]').click();
    find('[value=department]').click();
    find('dialog [type=submit]').click();
    expect(names()).toEqual(['Mira Doe', 'Iris Larsen']);
    const name = '<b>Editors</b>';
    save(name);
    expect(find('[data-view-picker]').value).toBe(name);
    expect(find('option b')).toBeNull();
    find('[data-all]').click();
    find('[data-share-view]').click();
    const link = new URL(find('dialog input').value);
    expect(link.href).toBe(location.href);
    expect(Object.fromEntries(link.searchParams)).toEqual({
      q: 'northwind.com', role: 'editor', status: 'active', dir: 'desc',
      columns: 'name,role,status,lastActive', limit: '25',
    });
    mount(link.search);
    expect(find('[data-view-picker]').value).toBe(name);
    update('[data-view-picker]', 'All members');
    expect(find('tbody .md-department-col')).not.toBeNull();
    update('[data-view-picker]', name);
    expect(find('tbody .md-department-col')).toBeNull();
    expect(find('[data-limit]').value).toBe('25');
    find('[data-delete-view]').click();
    find('dialog [type=submit]').click();
    expect(find('[data-view-picker]').value).toBe('All members');
    expect(find('[data-view-picker]').textContent).not.toContain(name);
    expect(readWorkspace().members.length).toBe(16);
    mount(link.search);
    expect(find('[data-view-picker]').value).toBe('Custom view');
    expect(find('[data-all]').checked).toBe(false);
    expect(names()).toEqual(['Mira Doe', 'Iris Larsen']);
  });

  it('only accepts known columns and resets sorting when the ordered column is hidden', () => {
    const view = readView('?role=unknown&status=no&limit=1&columns=status,status,unsafe&dir=desc&sort=role');
    expect(viewQuery(view)).toBe('columns=name%2Cstatus');
    mount('?sort=department&dir=desc');
    expect(find('[data-sort=department]').parentElement.getAttribute('aria-sort')).toBe('descending');
    find('[data-columns]').click();
    for (const box of document.querySelectorAll('dialog [name=column]')) box.click();
    find('dialog [type=submit]').click();
    expect(find('[data-sort=name]').parentElement.getAttribute('aria-sort')).toBe('ascending');
    expect(find('tbody tr').cells.length).toBe(2);
    expect(location.search).toBe('?columns=name');
    expect(find('[data-columns]')).toBe(document.activeElement);
  });

  it('exports chosen columns, with the member ID, name and email always available', async () => {
    mount('?columns=status');
    let csv;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.stubGlobal('URL', {
      createObjectURL(blob) { csv = blob; return 'blob:members'; },
      revokeObjectURL: vi.fn(),
    });
    find('[data-select]').click();
    find('[data-export]').click();
    expect((await csv.text()).split('\r\n')).toEqual([
      '"ID","Name","Email","Status"',
      '"USR-1039","Anya Trent","anya@studio.io","active"',
    ]);
  });

  it('recovers from invalid storage, rejects duplicate names and updates saved views across tabs', () => {
    const key = 'adminator-member-views-v1';
    localStorage.setItem(key, '{');
    mount('?status=pending');
    save('Invited');
    save('  INVITED  ');
    expect(find('.md-error').textContent).toContain('already in use');
    find('dialog [data-close]').click();
    localStorage.removeItem(key);
    window.dispatchEvent(new StorageEvent('storage', { key }));
    expect(find('[data-view-picker]').value).toBe('Pending invitations');
    expect(find('[data-delete-view]').hidden).toBe(true);
    expect(names()).toHaveLength(2);
  });

  it('keeps unsaved filters available if saving or clipboard access fails', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem() { throw new Error('Denied'); },
    });
    update('[data-role]', 'viewer');
    save('Viewers');
    expect(find('.md-error').textContent).toContain('could not save');
    find('dialog [data-close]').click();
    vi.stubGlobal('navigator', {});
    find('[data-share-view]').click();
    find('[data-copy-link]').click();
    await Promise.resolve();
    expect(find('dialog input').value).toBe(location.href);
    expect(find('.md-feedback').textContent).toContain('highlighted link');
  });

  it('reviews a selection across pages, leaves owners alone and applies one update per changed member', () => {
    find('[data-all]').click();
    find('[data-next]').click();
    find('[data-all]').click();
    find('[data-bulk-role]').click();
    expect(find('.md-intro').textContent).toContain('2 owners are excluded');
    expect(find('.md-review').textContent).not.toContain('John Doe');
    expect(find('.md-review').textContent).toContain('Sara Kim');
    expect(find('dialog [type=submit]').disabled).toBe(true);
    const before = readWorkspace();
    update('[name=bulkRole]', 'viewer');
    find('dialog [type=submit]').click();
    const after = readWorkspace();
    expect(after.members.every(member => ['owner', 'viewer'].includes(member.role))).toBe(true);
    expect(after.members.filter(member => member.role === 'owner')).toHaveLength(2);
    expect(after.activity.length - before.activity.length).toBe(11);
    expect(find('.md-bulk').hidden).toBe(true);
    expect(document.activeElement).toBe(find('[type=search]'));
  });

  it('blocks stale changes while the bulk review is open', () => {
    update('[data-role]', 'owner');
    find('[data-all]').click();
    expect(find('[data-bulk-role]').disabled).toBe(true);
    update('[data-view-picker]', 'Active admins');
    find('[data-all]').click();
    find('[data-bulk-role]').click();
    update('[name=bulkRole]', 'viewer');
    changeMemberRole('USR-1042', 'editor');
    const before = readWorkspace();
    find('dialog [type=submit]').click();
    expect(find('.md-error').textContent).toContain('Membership changed');
    expect(readWorkspace()).toEqual(before);
  });

  it('validates every target before a single atomic write, deduplicating repeated IDs', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeWorkspace(listener);
    try {
      const initial = readWorkspace();
      for (const invalid of [OWNER_ID, 'USR-0']) {
        expect(() => changeMemberRoles(['USR-1042', invalid], 'viewer')).toThrow();
      }
      expect(readWorkspace()).toEqual(initial);
      expect(listener).not.toHaveBeenCalled();
      const next = changeMemberRoles(['USR-1041', 'USR-1042', 'USR-1042'], 'viewer');
      expect(next.activity.length - initial.activity.length).toBe(2);
      expect(listener).toHaveBeenCalledExactlyOnceWith(next);
    } finally {
      unsubscribe();
    }
  });
});
