import { describe, expect, it } from 'vitest';
import { saveChatDraft, sendChatDraft } from '../src/assets/scripts/2026/chat-store.js';
import { initQuickChat, renderRecentChats } from '../src/assets/scripts/2026/recent-chats.js';

describe('chat links across the dashboard', () => {
  it('keeps unsent new contacts out of recents and lists their first sent message', () => {
    const list = document.createElement('div');
    const draft = saveChatDraft('USR-1033', null, 'Month-end review');
    renderRecentChats(list);
    expect(list.textContent).not.toContain('Carla Brun');
    sendChatDraft('USR-1033', draft);
    renderRecentChats(list);
    expect(list.firstElementChild.textContent).toContain('Carla Brun');
    expect(list.firstElementChild.getAttribute('href')).toBe('chat.html?thread=USR-1033');
  });

  it('uses the latest sent conversation for the dashboard card and Messages menu', () => {
    const host = document.createElement('section');
    host.innerHTML = '<span data-quick-chat-name></span><a data-quick-chat-open></a>' +
      '<div data-quick-chat-frame hidden><div data-quick-chat-messages></div></div>';
    const list = document.createElement('div');
    const dispose = initQuickChat(host);
    const draft = saveChatDraft('leo', null, 'Review <Friday> together');
    sendChatDraft('leo', draft);
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    renderRecentChats(list);

    expect(host.querySelector('[data-quick-chat-name]').textContent).toBe('Leo Reyes');
    expect(host.querySelector('a').getAttribute('href')).toBe('chat.html?thread=leo');
    expect(list.querySelector('a').getAttribute('href')).toBe('chat.html?thread=leo');
    expect(list.querySelectorAll('a')).toHaveLength(3);
    expect(list.querySelector('.dd-preview').textContent).toBe(draft.body);
    expect(host.querySelector('.chat-row.me .chat-bubble').textContent).toBe(draft.body);
    dispose();
  });
});
