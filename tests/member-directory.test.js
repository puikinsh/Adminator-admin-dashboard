import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountMemberDirectory } from '../src/assets/scripts/2026/member-directory.js';
import { changePlan, readBilling } from '../src/assets/scripts/2026/billing-store.js';
import { inviteMember, OWNER_ID, readWorkspace, setMemberStatus } from '../src/assets/scripts/2026/workspace-store.js';

describe('member directory', () => {
  let host;
  let directory;
  const find = selector => host.querySelector(selector);
  const rows = () => [...host.querySelectorAll('tbody tr')];
  function update(selector, value, type = 'change') {
    const field = find(selector);
    field.value = value;
    field.dispatchEvent(new Event(type, { bubbles: true }));
  }
  function submit(selector) {
    find(selector).dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }

  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
    directory = mountMemberDirectory(host);
  });

  afterEach(() => {
    directory.destroy();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('opens the canonical chat for eligible members and omits the action for self, pending and suspended profiles', () => {
    directory.openMember('USR-1042');
    expect(find('a[aria-label="Message Sara Kim"]').getAttribute('href')).toBe('chat.html?thread=sara');
    directory.openMember('USR-1033');
    expect(find('a[aria-label="Message Carla Brun"]').getAttribute('href')).toBe('chat.html?thread=USR-1033');
    for (const id of [OWNER_ID, 'USR-1038', 'USR-1034']) {
      directory.openMember(id);
      expect(find('dialog a[href^="chat.html"]')).toBeNull();
    }
  });

  it('combines search, role, and status filters and clears an empty result', () => {
    update('[data-role]', 'admin');
    update('[data-status]', 'active');
    expect(rows().length).toBeGreaterThan(1);
    update('[type=search]', 'USR-1042', 'input');
    expect(rows()).toHaveLength(1);
    expect(rows()[0].textContent).toContain('Sara Kim');
    update('[type=search]', 'not in this directory', 'input');
    expect(find('[data-empty]').hidden).toBe(false);
    expect(find('[data-export]').disabled).toBe(true);
    find('[data-reset]').click();
    expect(rows()).toHaveLength(10);
    expect(document.activeElement).toBe(find('[type=search]'));
  });

  it('sorts members, paginates, and selects visible members across pages', () => {
    const sort = find('[data-sort=name]');
    expect(sort.parentElement.getAttribute('aria-sort')).toBe('ascending');
    const first = rows()[0].textContent;
    sort.click();
    expect(sort.parentElement.getAttribute('aria-sort')).toBe('descending');
    expect(rows()[0].textContent).not.toBe(first);
    find('[data-all]').click();
    expect(find('[data-export]').textContent).toContain('(10)');
    find('[data-next]').click();
    expect(find('[data-all]').checked).toBe(false);
    find('[data-select]').click();
    expect(find('[data-all]').indeterminate).toBe(true);
    find('[data-prev]').click();
    expect(find('[data-all]').checked).toBe(true);
    expect(find('[data-export]').textContent).toContain('(11)');
    find('[data-clear]').click();
    expect(find('[data-all]').checked).toBe(false);
    update('[data-limit]', '50');
    expect(rows()).toHaveLength(readWorkspace().members.length);
  });

  it('shows duplicate email errors and renders new member names as text', () => {
    const closed = vi.fn();
    host.addEventListener('member-directory-close', closed);
    find('[data-invite]').click();
    expect(document.activeElement).toBe(find('[name=name]'));
    update('[name=name]', '<b>New member</b>');
    update('[name=email]', readWorkspace().members[0].email);
    submit('[data-invite-form]');
    expect(find('[role=alert]').textContent).toMatch(/already/i);
    update('[name=email]', 'new@example.com');
    update('[name=role]', 'editor');
    submit('[data-invite-form]');
    expect(closed).toHaveBeenCalledOnce();
    expect(find('dialog').hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(find('[data-invite]'));
    update('[type=search]', 'new@example.com', 'input');
    expect(find('tbody strong').textContent).toBe('<b>New member</b>');
    expect(find('tbody b')).toBeNull();
    find('[data-member]').click();
    expect(find('dialog .md-status').textContent).toBe('Pending');
    expect(find('dialog time').dateTime).toBe(readWorkspace().activity[0].at);
    find('[data-status-action]').click();
    find('[data-keep]').click();
    expect(find('[data-confirm-box]').hidden).toBe(true);
    find('[data-status-action]').click();
    find('[data-confirm]').click();
    expect(rows()).toHaveLength(0);
    expect(closed).toHaveBeenCalledTimes(2);
  });

  it('records role and access updates and restores focus to the rebuilt profile trigger', () => {
    update('[type=search]', 'sara.kim', 'input');
    find('[data-member]').click();
    update('[name=role]', 'editor');
    submit('[data-role-form]');
    expect(find('[name=role]').value).toBe('editor');
    expect(find('.md-history').textContent).toContain('from admin to editor');
    find('[data-status-action]').click();
    find('[data-confirm]').click();
    expect(find('dialog .md-status').textContent).toBe('Suspended');
    find('[data-status-action]').click();
    expect(find('dialog .md-status').textContent).toBe('Active');
    find('dialog').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.activeElement).toBe(find('[data-member]'));
    expect(find('tbody .md-role-col').textContent).toBe('Editor');
  });

  it('rechecks seats on reactivation and allows pending invitations even at capacity', () => {
    for (const id of ['USR-1042', 'USR-1041', 'USR-1040']) setMemberStatus(id, 'suspended');
    directory.openMember('USR-1034');
    const before = readWorkspace();
    changePlan(readBilling(), 'starter', 'monthly');
    find('[data-status-action]').click();
    expect(readWorkspace()).toEqual(before);
    expect(find('dialog [role=alert]').textContent).toContain('All 10 Starter seats are in use');
    expect(find('dialog [role=alert] a').getAttribute('href')).toBe('billing.html');

    directory.close();
    find('[data-invite]').click();
    update('[name=name]', 'Sam');
    update('[name=email]', 'sam@example.org');
    submit('[data-invite-form]');
    expect(readWorkspace().members[0]).toMatchObject({ name: 'Sam', status: 'pending' });

    directory.openMember('USR-1034');
    changePlan(readBilling(), 'team', 'monthly');
    find('[data-status-action]').click();
    expect(find('dialog .md-status').textContent).toBe('Active');
    expect(find('dialog [role=alert]').textContent).toBe('');
  });

  it('protects owner profiles and closes programmatically without a route change event', () => {
    const closed = vi.fn();
    host.addEventListener('member-directory-close', closed);
    directory.openMember(OWNER_ID);
    expect(find('dialog .md-identity strong').textContent).toBe('John Doe');
    expect(find('[data-role-form]')).toBeNull();
    expect(find('[data-status-action]')).toBeNull();
    directory.close();
    expect(find('dialog').hasAttribute('open')).toBe(false);
    expect(closed).not.toHaveBeenCalled();
  });

  it('falls back to an inline keyboard-accessible form when modal dialogs are unsupported', () => {
    Object.defineProperty(find('dialog'), 'showModal', { value: undefined });
    Object.defineProperty(find('dialog'), 'close', { value: undefined });
    directory.openInvite(find('[data-invite]'));
    expect(find('dialog').getAttribute('role')).toBe('region');
    expect(document.activeElement).toBe(find('[name=name]'));
    find('[name=name]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(find('dialog').hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(find('[data-invite]'));
  });

  it('exports selected rows across filters and quotes spreadsheet formula prefixes', async () => {
    inviteMember({ name: '=Formula, "quoted"', email: 'csv@example.com' });
    update('[type=search]', 'csv@example.com', 'input');
    find('[data-select]').click();
    update('[type=search]', 'sara.kim', 'input');
    let exported;
    vi.useFakeTimers();
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', {
      createObjectURL(blob) { exported = blob; return 'blob:members'; },
      revokeObjectURL,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    find('[data-export]').click();
    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:members');
    const text = await exported.text();
    expect(text).toContain('"\'=Formula, ""quoted"""');
    expect(text).toContain('csv@example.com');
    expect(text).not.toContain('sara.kim');
  });
});
