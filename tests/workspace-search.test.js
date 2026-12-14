import { describe, expect, it, vi } from 'vitest';
import { readEvents, writeEvent } from '../src/assets/scripts/2026/calendar-store.js';
import { saveChatDraft, sendChatDraft } from '../src/assets/scripts/2026/chat-store.js';
import { discardDraft, prepareDraft, saveDraft, sendDraft, setArchived } from '../src/assets/scripts/2026/mail-store.js';
import { saveTask } from '../src/assets/scripts/2026/task-store.js';
import { cancelInvitation, inviteMember } from '../src/assets/scripts/2026/workspace-store.js';
import { searchWorkspace } from '../src/assets/scripts/2026/workspace-search.js';

const links = query => searchWorkspace(query).map(result => result.href);

describe('Workspace search', () => {
  it('groups matching profiles, conversations and mail, prioritizing an exact match', () => {
    const results = searchWorkspace('  sara   KIM');
    expect(results.map(item => item.group)).toEqual(['Members', 'Chat', 'Mail', 'Mail', 'Tasks']);
    expect(results[0]).toMatchObject({ label: 'Sara Kim', href: 'workspace.html#member-USR-1042' });
    expect(results.at(-1)).toMatchObject({ label: 'Test mobile navigation', href: 'projects.html?project=project-website&task=task-navigation' });
    expect(links('website redesign')[0]).toBe('projects.html?project=project-website');
    expect(links('usr-1042')).toEqual([results[0].href]);
    expect(links('Pricing sync')).toEqual(['calendar.html?event=pricing-sync', 'chat.html?thread=sara']);
    expect(links('q2 launch deck')).toEqual(['chat.html?thread=sara']);
    expect(links('dependency bump merged')).toEqual(['email.html?folder=inbox&thread=dependencies']);
  });

  it('links invoice numbers to billing history', () => {
    expect(links('inv 2026 012')).toEqual(['billing.html?invoice=INV-2026-012']);
    expect(links('team monthly invoice')).toHaveLength(4);
  });

  it('links orders to the right report week and caps results even when many orders match', () => {
    expect(links('ord 10522')).toEqual(['sales.html?period=prior&order=ORD-10522']);
    expect(links('ORD-10569')).toEqual(['sales.html?order=ORD-10569']);
    const results = searchWorkspace('desk lamp retail').filter(result => result.group === 'Orders');
    expect(results).toHaveLength(4);
    expect(results.every(({ detail }) => detail.includes('Arc desk lamp') && detail.includes('Retail'))).toBe(true);
    expect(links('ORD-10400')).toEqual([]);
  });

  it('reflects invite and calendar changes immediately and ignores removed records', () => {
    const { members: [member] } = inviteMember({ name: 'Līga Ozola', email: 'liga@example.org' });
    expect(links('liga ozola')).toEqual([`workspace.html#member-${member.id}`]);
    cancelInvitation(member.id);
    expect(links('liga ozola')).toEqual([]);
    const task = saveTask(null, { title: 'Run Åland tour', dueDate: '2026-04-19', assigneeId: '', completed: false });
    expect(links('Aland tour')).toEqual([`calendar.html?task=${task.id}`]);
    saveTask(task, { ...task, title: 'Collect map' });
    expect(links('Aland tour')).toEqual([]);
    const event = readEvents().find(item => item.title === 'Sprint planning');
    expect(links(event.title)).toEqual([`calendar.html?event=${event.id}`]);
    writeEvent(event, null);
    expect(links(event.title)).toEqual([]);
  });

  it('keeps unsent messages and discarded drafts private and shows snippets from sent mail and chat', () => {
    const body = `${'Intro '.repeat(30)}Sequoia release`;
    const draft = saveDraft({ ...prepareDraft(), to: 'leo@example.org', subject: 'Release notes', body });
    const chat = saveChatDraft('sara', null, body);
    expect(links('sequoia')).toEqual([]);
    const thread = sendDraft(draft);
    sendChatDraft('sara', chat);
    const results = searchWorkspace('sequoia');
    expect(results.map(({ href }) => href)).toEqual(['chat.html?thread=sara', `email.html?folder=sent&thread=${thread}`]);
    expect(results.every(({ detail }) => detail.includes('Sequoia release') && detail.length <= 96)).toBe(true);
    setArchived('dependencies', true);
    expect(links('dependency bump')).toEqual(['email.html?folder=archive&thread=dependencies']);
    discardDraft(saveDraft({ ...prepareDraft(), body: 'Discarded privately' }));
    expect(links('Discarded privately')).toEqual([]);
  });

  it('handles punctuation, invalid storage and unavailable storage without broadening the results', () => {
    for (const query of [' ', 's', '.*', '[]', null, undefined]) expect(links(query)).toEqual([]);
    localStorage.setItem('adminator-workspace-v1', '{');
    localStorage.setItem('adminator-tasks-v1:task-flight', '["invalid"]');
    expect(links('book boss flight')).toEqual(['calendar.html?task=task-flight']);
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('Storage disabled'); });
    expect(links('invoice approval')).toEqual(['calendar.html?event=sample-11', 'email.html?folder=inbox&thread=invoice']);
  });
});
