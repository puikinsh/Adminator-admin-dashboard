import { afterEach, describe, expect, it, vi } from 'vitest';
import template from '../src/chat.html?raw';
import { initChat } from '../src/assets/scripts/2026/chat.js';
import { setMemberStatus } from '../src/assets/scripts/2026/workspace-store.js';
import { CHAT_KEY, readChats, saveChatDraft, sendChatDraft } from '../src/assets/scripts/2026/chat-store.js';

const find = name => document.querySelector(`[data-chat-${name}]`);
const threadLink = id => find('list').querySelector(`[data-chat-id="${id}"]`);
const get = id => readChats().find(item => item.id === id);
let dispose;

function mount(query = '') {
  dispose?.();
  history.replaceState(null, '', `/chat.html${query}`);
  const html = new DOMParser().parseFromString(template, 'text/html');
  document.body.replaceChildren(html.querySelector('[data-chat-page]'));
  const dialog = find('picker');
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; };
  dispose = initChat();
}

function type(name, value) {
  find(name).value = value;
  find(name).dispatchEvent(new Event('input'));
}

function submit() {
  find('form').dispatchEvent(new Event('submit', { cancelable: true }));
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
});

describe('Team chat', () => {
  it('updates the visible conversation selection across layout changes and preserves list focus', () => {
    const splitView = Object.assign(new window.EventTarget(), { matches: false });
    vi.spyOn(window, 'matchMedia').mockReturnValue(splitView);
    mount();
    threadLink('leo').focus();
    expect(threadLink('sara').hasAttribute('aria-current')).toBe(false);
    splitView.matches = true;
    splitView.dispatchEvent(new Event('change'));
    expect(threadLink('sara').getAttribute('aria-current')).toBe('page');
    expect(document.activeElement).toBe(threadLink('leo'));
    splitView.matches = false;
    splitView.dispatchEvent(new Event('change'));
    expect(threadLink('sara').hasAttribute('aria-current')).toBe(false);
  });

  it('edits one preview without replacing the conversation list or losing the active history', () => {
    mount('?thread=sara');
    const peer = threadLink('leo');
    const active = threadLink('sara');
    const message = find('messages').querySelector('article');
    type('input', 'Hello');
    expect(threadLink('sara')).toBe(active);
    expect(threadLink('leo')).toBe(peer);
    expect(active.textContent).toContain('Draft · Hello');
    type('input', '');
    expect(active.textContent).toContain('Calendar invite');
    saveChatDraft('leo', null, 'Peer draft');
    window.dispatchEvent(new StorageEvent('storage', { key: `${CHAT_KEY}leo:draft` }));
    expect(threadLink('leo').textContent).toContain('Peer draft');
    expect(find('messages').querySelector('article')).toBe(message);
    type('input', 'Continuing here');
    type('search', 'Sara');
    expect(threadLink('sara').textContent).toContain('Continuing here');
  });

  it('searches contacts and restores conversation list and focus using Back', async () => {
    mount();
    expect(find('page').dataset.view).toBe('list');
    expect(find('list').children).toHaveLength(8);
    type('search', 'engineering');
    expect(find('list').children).toHaveLength(2);
    expect(threadLink('leo').getAttribute('href')).toBe('chat.html?thread=leo');
    threadLink('leo').click();
    expect(find('page').dataset.view).toBe('thread');
    expect(find('name').textContent).toBe('Leo Reyes');
    expect(document.activeElement).toBe(find('name'));
    const back = new Promise(resolve => window.addEventListener('popstate', resolve, { once: true }));
    find('back').click();
    await back;
    expect(find('page').dataset.view).toBe('list');
    expect(document.activeElement).toBe(threadLink('leo'));
    type('search', 'unmatched contact');
    expect(find('list').textContent).toBe('No matching conversations.');
  });

  it('keeps unsent text scoped to the selected contact through switches and reload', () => {
    mount('?thread=sara');
    type('input', 'Bring the Q2 deck');
    threadLink('leo').click();
    expect(find('input').value).toBe('');
    type('input', 'Ready to deploy?');
    threadLink('sara').click();
    expect(find('input').value).toBe('Bring the Q2 deck');
    expect(threadLink('leo').textContent).toContain('Draft · Ready to deploy?');
    mount('?thread=leo');
    expect(find('input').value).toBe('Ready to deploy?');
    expect(find('status').textContent).toBe('Draft saved');
  });

  it('sends plain text once, clears its draft, and retains message history and ordering on reload', () => {
    mount('?thread=leo');
    const body = 'Reviewed on mobile.\n<em>Good to go!</em>';
    type('input', body);
    submit();
    submit();
    mount('?thread=leo');
    expect(find('input').value).toBe('');
    expect(find('messages').textContent).toContain(body);
    expect(find('messages').querySelector('em')).toBeNull();
    expect(get('leo').messages.filter(message => message.body === body)).toHaveLength(1);
    expect(readChats()[0].id).toBe('leo');
    expect(get('sara').messages.some(message => message.body === body)).toBe(false);
  });

  it('links the seeded calendar invite and treats user-authored invites as plain text', () => {
    mount('?thread=sara');
    const link = find('messages').querySelector('a');
    expect(link.getAttribute('href')).toBe('calendar.html?event=pricing-sync');
    expect(link.textContent).toBe('Open in calendar');
    type('input', 'calendar.html?event=pricing-sync');
    submit();
    expect(find('messages').querySelectorAll('a')).toHaveLength(1);
  });

  it('preserves unsaved text per thread when a storage write fails and retries on send', () => {
    mount('?thread=sara');
    const storage = window.localStorage;
    const owner = Object.hasOwn(storage, 'setItem') ? storage : Object.getPrototypeOf(storage);
    const blocked = vi.spyOn(owner, 'setItem').mockImplementation(() => { throw new Error('Quota'); });
    type('input', 'Keep my working copy.');
    submit();
    expect(find('status').textContent).toContain('Could not save');
    threadLink('leo').click();
    threadLink('sara').click();
    expect(find('input').value).toBe('Keep my working copy.');
    blocked.mockRestore();
    submit();
    expect(get('sara').messages.at(-1).body).toBe('Keep my working copy.');
    expect(get('sara').draft).toBeNull();
  });

  it('starts a new workspace contact without adding an empty conversation and reuses the same draft and history', () => {
    mount();
    find('new').click();
    expect(find('picker').open).toBe(true);
    type('member-search', 'c.brun@');
    const link = find('members').querySelector('a');
    expect(link.getAttribute('aria-label')).toBe('Carla Brun');
    link.click();
    expect(location.search).toBe('?thread=USR-1033');
    expect(find('name').textContent).toBe('Carla Brun');
    expect(find('messages').textContent).toContain('Start a conversation');
    expect(threadLink('USR-1033')).toBeNull();
    expect(get('USR-1033')).toBeUndefined();
    type('input', 'First draft');
    expect(threadLink('USR-1033').textContent).toContain('First draft');
    type('input', '');
    expect(threadLink('USR-1033')).toBeNull();
    type('input', 'Could you review the report?');
    expect(threadLink('USR-1033').textContent).toContain('Draft');
    mount('?thread=USR-1033');
    expect(find('input').value).toBe('Could you review the report?');
    submit();
    mount();
    expect(readChats()[0].id).toBe('USR-1033');
    expect(readChats().filter(thread => thread.id === 'USR-1033')).toHaveLength(1);
    threadLink('USR-1033').click();
    expect(find('messages').querySelectorAll('article')).toHaveLength(1);
    expect(find('input').value).toBe('');
  });

  it('recovers the first unsaved message from the picker when browser storage is full', () => {
    mount('?thread=USR-1033');
    const storage = window.localStorage;
    const owner = Object.hasOwn(storage, 'setItem') ? storage : Object.getPrototypeOf(storage);
    const blocked = vi.spyOn(owner, 'setItem').mockImplementation(() => { throw new Error('Quota'); });
    type('input', 'Retain the first note');
    find('back').click();
    expect(threadLink('USR-1033')).toBeNull();
    find('new').click();
    type('member-search', 'Carla');
    find('members').querySelector('a').click();
    expect(find('input').value).toBe('Retain the first note');
    expect(find('status').textContent).toContain('Could not save');
    blocked.mockRestore();
    submit();
    expect(get('USR-1033').messages[0].body).toBe('Retain the first note');
  });

  it('dismisses the picker on the first Escape with a populated search and restores launcher focus', () => {
    mount();
    find('new').click();
    type('member-search', 'Engineering');
    const key = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    find('member-search').dispatchEvent(key);
    expect(key.defaultPrevented).toBe(true);
    expect(find('picker').open).toBe(false);
    expect(document.activeElement).toBe(find('new'));
    find('new').click();
    find('cancel').click();
    expect(document.activeElement).toBe(find('new'));
    find('new').click();
    find('picker').dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(find('picker').open).toBe(false);
    expect(document.activeElement).toBe(find('new'));
  });

  it('uses the existing seeded identity and excludes self, inactive members and the bot from the member picker', () => {
    mount();
    find('new').click();
    expect(find('members').textContent).not.toMatch(/John Doe|Yuki Tanaka|Paolo Vega|Finance Bot/);
    type('member-search', 'not found');
    expect(find('members').textContent).toContain('No matching members');
    type('member-search', 'Sara');
    expect(find('members').querySelector('a').getAttribute('href')).toBe('chat.html?thread=sara');
    find('members').querySelector('a').click();
    expect(find('messages').querySelector('a').textContent).toBe('Open in calendar');
    expect(document.activeElement).toBe(find('name'));
  });

  it('closes messaging access on suspension, preserves history and resumes the draft on reactivation', () => {
    mount('?thread=USR-1033');
    type('input', 'Initial note');
    submit();
    type('input', 'Keep this draft');
    const draft = get('USR-1033').draft;
    setMemberStatus('USR-1033', 'suspended');
    expect(find('input').readOnly).toBe(true);
    expect(find('input').value).toBe('Keep this draft');
    expect(find('messages').textContent).toContain('Initial note');
    expect(() => sendChatDraft('USR-1033', draft)).toThrow('unavailable');
    expect(() => saveChatDraft('USR-1033', draft, 'new text')).toThrow('unavailable');
    setMemberStatus('USR-1033', 'active');
    expect(find('input').readOnly).toBe(false);
    submit();
    expect(get('USR-1033').messages).toHaveLength(2);
  });

  it('does not expose a different recipient for unknown, self or newly suspended empty links', () => {
    for (const id of ['unrecognized', '__proto__', 'USR-1043', 'USR-1034']) {
      mount(`?thread=${id}`);
      expect(find('name').textContent).toBe('Conversation unavailable');
      expect(find('form').hidden).toBe(true);
    }
    mount('?thread=USR-1033');
    setMemberStatus('USR-1033', 'suspended');
    expect(find('form').hidden).toBe(true);
    expect(find('messages').querySelector('a').href).toMatch(/chat.html$/);
    setMemberStatus('USR-1033', 'active');
    expect(find('form').hidden).toBe(false);
    expect(find('name').textContent).toBe('Carla Brun');
  });

  it('rejects stale drafts and makes retrying a sent draft idempotent', () => {
    const draft = saveChatDraft('mira', null, 'Can we meet?');
    const updated = saveChatDraft('mira', draft, 'Can we meet tomorrow?');
    expect(() => sendChatDraft('mira', draft)).toThrow('changed in another tab');
    sendChatDraft('mira', updated);
    sendChatDraft('mira', updated);
    expect(() => saveChatDraft('mira', updated, 'Late edit')).toThrow('changed in another tab');
    expect(get('mira').draft).toBeNull();
    expect(get('mira').messages.filter(message => message.outgoing)).toHaveLength(1);
  });
});
