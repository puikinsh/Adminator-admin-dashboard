import { afterEach, describe, expect, it, vi } from 'vitest';
import template from '../src/chat.html?raw';
import { initChat } from '../src/assets/scripts/2026/chat.js';
import { readChats, saveChatDraft, sendChatDraft } from '../src/assets/scripts/2026/chat-store.js';

const find = name => document.querySelector(`[data-chat-${name}]`);
const threadLink = id => find('list').querySelector(`[data-chat-id="${id}"]`);
const get = id => readChats().find(item => item.id === id);
let dispose;

function mount(query = '') {
  dispose?.();
  history.replaceState(null, '', `/chat.html${query}`);
  const html = new DOMParser().parseFromString(template, 'text/html');
  document.body.replaceChildren(html.querySelector('[data-chat-page]'));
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
  it('searches contacts and restores conversation list and focus using Back', async () => {
    mount();
    expect(find('page').dataset.view).toBe('list');
    expect(find('list').children).toHaveLength(8);
    type('search', 'engineering');
    expect(find('list').children).toHaveLength(1);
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
