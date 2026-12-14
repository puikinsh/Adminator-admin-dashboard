import { afterEach, describe, expect, it, vi } from 'vitest';
import { initAnalystPage } from '../src/assets/scripts/2026/analyst.js';
import { conversationUrl, newConversation, openLibrary, readConversations } from '../src/assets/scripts/2026/analyst-store.js';
import { searchWorkspace } from '../src/assets/scripts/2026/workspace-search.js';

function setup(url = '/analyst.html') {
  history.replaceState(null, '', url);
  document.body.innerHTML = '<div data-analyst-page></div>';
  initAnalystPage();
  return document.querySelector('[data-analyst-page]');
}

function type(text) {
  const field = document.querySelector('[data-analyst-question]');
  field.value = text;
  field.dispatchEvent(new Event('input'));
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  history.replaceState(null, '', '/');
});

describe('Sales analyst conversations', () => {
  it('resumes a report draft and scopes each follow-up and its evidence across reloads', async () => {
    vi.useFakeTimers();
    const host = setup('?period=prior&channel=retail');
    type('How many orders?');
    expect(searchWorkspace('How many orders')).toEqual([]);
    host.querySelector('[data-analyst-send]').click();
    type('And this week?');
    await vi.runAllTimersAsync();
    const result = searchWorkspace('How many orders')[0];
    expect(result.group).toBe('Analyst');
    expect(searchWorkspace('And this week')).toEqual([]);
    const reopened = setup(result.href);
    expect(reopened.querySelector('textarea').value).toBe('And this week?');
    expect(reopened.querySelector('.analyst-user').textContent).toBe('How many orders?');
    reopened.querySelector('[data-analyst-send]').click();
    await vi.runAllTimersAsync();
    const restored = setup();
    expect(restored.querySelector('textarea').value).toBe('');
    const links = [...restored.querySelectorAll('[data-analyst-orders]')].map(link => link.getAttribute('href'));
    expect(links).toEqual(['sales.html?period=prior&channel=retail#orders', 'sales.html?period=prior&channel=retail#orders', 'sales.html?channel=retail#orders']);
    expect(restored.querySelectorAll('[data-analyst-answer]')[2].textContent).toContain('19 orders');
  });

  it('leaves interrupted questions retryable without leaking a late response to the next chat', async () => {
    vi.useFakeTimers();
    const host = setup();
    type('Which day had the highest sales?');
    host.querySelector('[data-analyst-send]').click();
    const original = location.href;
    host.querySelectorAll('[data-chat-id]')[1].click();
    type('New chat draft');
    await vi.runAllTimersAsync();
    expect(host.querySelectorAll('[data-analyst-answer]')).toHaveLength(1);
    const previous = setup(original);
    expect(previous.querySelector('textarea').value).toBe('');
    previous.querySelector('[data-analyst-retry]').click();
    await vi.runAllTimersAsync();
    expect(previous.querySelectorAll('.analyst-user')).toHaveLength(1);
    const evidence = previous.querySelectorAll('[data-analyst-orders]')[1];
    expect(evidence.getAttribute('href')).toBe('sales.html?day=2026-12-04#orders');
  });

  it('shows saved service answers as plain text without re-sending a question or trusting stored links', async () => {
    document.head.innerHTML = '<meta name="adminator-analyst-endpoint" content="/api/sales-analyst">';
    const answer = '<img src="bad"> A sample response';
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ answer }) });
    vi.stubGlobal('fetch', fetch);
    const host = setup('?channel=partner');
    host.querySelector('[data-analyst-suggestion]').click();
    await vi.waitFor(() => expect(host.querySelectorAll('[data-analyst-answer]')).toHaveLength(2));
    const restored = setup();
    expect(restored.querySelectorAll('.analyst-answer p')[1].textContent).toBe(answer);
    expect(restored.querySelector('img')).toBeNull();
    expect(fetch).toHaveBeenCalledOnce();
    expect(restored.querySelectorAll('[data-analyst-orders]')[1].getAttribute('href')).toBe('sales.html?channel=partner#orders');
  });

  it('preserves both edits if the same draft changed in another tab', () => {
    const first = openLibrary(new URLSearchParams());
    const second = openLibrary(new URLSearchParams());
    first.active.draft = 'Original work';
    first.save(first.active);
    second.active.draft = 'Other work';
    expect(second.remove(second.active)).toBe(false);
    second.save(second.active);
    expect(second.active.id).not.toBe(first.active.id);
    expect(second.notice).toMatch(/separate copy/);
    expect(readConversations().map(chat => chat.draft)).toEqual(expect.arrayContaining(['Original work', 'Other work']));
  });

  it('ignores malformed data, validates filters and rebuilds evidence from local orders', () => {
    localStorage.setItem('adminator-analyst-v1:invalid', '{');
    const library = openLibrary(new URLSearchParams());
    const chat = newConversation('<img> Example', { period: 'prior' });
    chat.turns = [null, { question: '<script>', answer: {
      title: 'Result', text: 'Sample', hasEvidence: true, orderId: 'ORD-10522&channel=retail',
      filters: { period: 'prior', channel: 'unknown' }, href: 'https://example.com',
    } }];
    library.save(chat);
    const host = setup(conversationUrl(chat));
    expect(host.querySelector('[data-chat-title]').textContent).toBe('<img> Example');
    expect(host.querySelector('img, script')).toBeNull();
    expect(host.querySelectorAll('[data-analyst-orders]')[1].getAttribute('href')).toBe('sales.html?period=prior#orders');
    expect(readConversations()).toHaveLength(4);
  });

  it('keeps unsaved changes in memory if storage is blocked and warns about reloads', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('Blocked'); });
    const host = setup();
    type('Still here');
    expect(host.querySelector('[data-draft-state]').textContent).toMatch(/Storage unavailable/);
    host.querySelectorAll('[data-chat-id]')[1].click();
    host.querySelector('[data-chat-id]').click();
    expect(host.querySelector('textarea').value).toBe('Still here');
  });
});
