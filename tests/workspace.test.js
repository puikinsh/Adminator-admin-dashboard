import { afterEach, describe, expect, it } from 'vitest';
import template from '../src/workspace.html?raw';
import { initWorkspace } from '../src/assets/scripts/2026/workspace.js';
import { inviteMember, readWorkspace, saveWorkspaceSettings } from '../src/assets/scripts/2026/workspace-store.js';

let dispose;
const find = selector => document.querySelector(selector);
const visiblePanel = () => find('[data-ws-panel]:not([hidden])').dataset.wsPanel;

function mount(hash = '') {
  window.history.replaceState(null, '', `/workspace.html${hash}`);
  const page = new DOMParser().parseFromString(template, 'text/html');
  document.body.replaceChildren(page.querySelector('[data-workspace]'));
  dispose = initWorkspace();
}

function navigate(hash) {
  window.history.pushState(null, '', hash);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

function saveSettings() {
  find('[data-ws-form]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
  window.history.replaceState(null, '', '/');
});

describe('Workspace page', () => {
  it('only mounts on workspace pages', () => {
    expect(initWorkspace()).toBeUndefined();
  });

  it('shows the section from the URL and falls back to Members for unknown sections', () => {
    mount('#settings');
    expect(visiblePanel()).toBe('settings');
    expect(find('a[aria-current="page"]').hash).toBe('#settings');
    navigate('#activity');
    expect(visiblePanel()).toBe('activity');
    expect(document.title).toContain('Activity');
    expect(document.activeElement.hash).toBe('#activity');
    navigate('#missing');
    expect(visiblePanel()).toBe('members');
    expect(find('a[aria-current="page"]').hash).toBe('#members');
  });

  it('routes shortcuts to the directory and discards a dismissed dialog fragment', () => {
    mount('#invite');
    expect(find('dialog').open).toBe(true);
    expect(find('dialog [name="email"]')).not.toBeNull();
    navigate('#settings');
    expect(find('dialog').open).toBe(false);
    navigate('#profile');
    expect(visiblePanel()).toBe('members');
    expect(find('dialog').textContent).toContain('John Doe');
    find('dialog [data-close]').click();
    expect(window.location.hash).toBe('#members');
    expect(document.activeElement.hash).toBe('#members');
  });

  it('opens linked profiles off the first page and returns to the members tab on close', () => {
    mount('#member-USR-1028');
    expect(find('dialog').open).toBe(true);
    expect(find('dialog').textContent).toContain('Tom Park');
    find('dialog [data-close]').click();
    expect(window.location.hash).toBe('#members');
    navigate('#member-USR-1042');
    expect(find('dialog').textContent).toContain('Sara Kim');
    navigate('#member-USR-999');
    expect(find('dialog').open).toBe(false);
    expect(visiblePanel()).toBe('members');
  });

  it('saves the name and role, including after reload, and uses the new role when inviting', () => {
    mount('#settings');
    find('#ws-name').value = '  Finch Studio ';
    find('#ws-role').value = 'editor';
    saveSettings();
    expect(find('#ws-name').value).toBe('Finch Studio');
    expect(find('[data-ws-name]').textContent).toBe('Finch Studio');
    expect(find('[data-ws-feedback]').textContent).toBe('Changes saved.');
    dispose();
    mount('#invite');
    expect(find('dialog [name=role]').value).toBe('editor');
    expect(find('#ws-name').value).toBe('Finch Studio');
  });

  it('preserves an unfinished field while reflecting other settings changes', () => {
    mount('#settings');
    find('#ws-name').value = 'My draft';
    saveWorkspaceSettings({ name: 'Another tab', defaultRole: 'admin' });
    expect(find('#ws-name').value).toBe('My draft');
    expect(find('[data-ws-name]').textContent).toBe('Another tab');
    expect(find('#ws-role').value).toBe('admin');
  });

  it('announces an invalid name and leaves the saved settings unchanged', () => {
    mount('#settings');
    find('#ws-name').value = '   ';
    saveSettings();
    expect(find('[data-ws-feedback]').textContent).toContain('workspace name');
    expect(readWorkspace().settings.name).toBe('Adminator');
    find('#ws-name').dispatchEvent(new Event('input', { bubbles: true }));
    expect(find('[data-ws-feedback]').textContent).toBe('');
  });

  it('renders new activity newest first with machine-readable dates and literal user text', () => {
    mount('#activity');
    const before = readWorkspace().members.length;
    saveWorkspaceSettings({ name: '<b>Studio</b>', defaultRole: 'viewer' });
    inviteMember({ name: '<em>Sage</em>', email: 'sage@example.org' });
    const [invite, settings] = document.querySelectorAll('.ws-events li');
    expect(invite.textContent).toContain('<em>Sage</em>');
    expect(settings.textContent).toContain('<b>Studio</b>');
    expect(invite.querySelector('em')).toBeNull();
    expect(find('[data-ws-name] b')).toBeNull();
    expect(invite.querySelector('time').dateTime).toBe(readWorkspace().activity[0].at);
    expect(find('[data-ws-count]').textContent).toBe(String(before + 1));
  });
});
