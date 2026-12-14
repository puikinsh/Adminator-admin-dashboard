import { describe, expect, it, vi } from 'vitest';
import {
  MAIL_KEY, MAIL_USER, archiveSelected, discardDraft, listMail, markRead, prepareDraft, readMail, saveDraft, sendDraft, setArchived, setStarred,
} from '../src/assets/scripts/2026/mail-store.js';

function blockStorageMethod(method) {
  const storage = window.localStorage;
  const owner = Object.hasOwn(storage, method) ? storage : Object.getPrototypeOf(storage);
  return vi.spyOn(owner, method).mockImplementation(() => { throw new Error('Storage disabled'); });
}

const listing = (folder, query) => listMail(readMail(), folder, query);
const message = () => ({ ...prepareDraft(), to: 'sara@example.com', subject: 'Launch day', body: 'Ready to go.' });

describe('mail folders', () => {
  it('derives inbox counts and searches subjects, labels, participants and message bodies', () => {
    expect(listing('inbox')).toHaveLength(10);
    expect(listing('inbox').filter(row => row.unread)).toHaveLength(5);
    expect(listing('inbox', ' INV-2026-104 ').map(row => row.id)).toEqual(['invoice']);
    expect(listing('inbox', 'Finance')).toHaveLength(2);
    expect(listing('inbox', 'sara.kim@northwind.com')).toHaveLength(2);
    expect(listing('inbox', 'dark-mode pass')).toHaveLength(1);
    expect(listing('inbox', 'no such thread')).toHaveLength(0);
    expect(listing('drafts')).toEqual([]);
    expect(listing('sent')).toEqual([]);
  });

  it('persists read and archive updates independently and restores an archived thread', () => {
    markRead('launch');
    setArchived('launch', true);
    expect(listing('inbox')).toHaveLength(9);
    expect(listing('archive').map(row => row.id)).toEqual(['launch']);
    setArchived('launch', false);
    expect(listing('inbox').find(row => row.id === 'launch').unread).toBe(false);
    expect(listing('archive')).toEqual([]);
  });

  it('keeps stars independent of folder, draft and read state', () => {
    const draft = saveDraft({ ...prepareDraft({ reply: 'statement' }), body: 'Ready to review' });
    setStarred('statement', true);
    markRead('statement', false);
    setArchived('statement', true);
    expect(listing('starred', 'Finance').map(row => [row.id, row.unread])).toEqual([['statement', true]]);
    expect(listing('inbox').some(row => row.id === 'statement')).toBe(false);
    expect(listing('drafts').map(row => row.id)).toEqual([draft.id]);
    setStarred('statement', false);
    expect(listing('starred')).toEqual([]);
    expect(listing('archive').map(row => row.id)).toEqual(['statement']);
    sendDraft(draft);
    expect(listing('archive')[0].unread).toBe(false);
    markRead('statement', false);
    expect(listing('archive')[0].unread).toBe(true);
  });

  it('undoes only its own archived rows and reports partial storage failures', () => {
    const owner = Object.hasOwn(localStorage, 'setItem') ? localStorage : Object.getPrototypeOf(localStorage);
    const original = owner.setItem;
    const spy = vi.spyOn(owner, 'setItem').mockImplementation(function (key, value) {
      if (key.endsWith(':coffee')) throw new Error('Storage unavailable');
      original.call(this, key, value);
    });
    const first = archiveSelected(['invoice', 'statement', 'coffee']);
    spy.mockRestore();
    expect(first.changed).toEqual(['invoice', 'statement']);
    expect(first.error).toMatch(/save mail/);
    setArchived('invoice', false);
    setArchived('invoice', true);
    expect(archiveSelected(first.changed, first.token).changed).toEqual(['statement']);
    expect(listing('archive').map(row => row.id)).toEqual(['invoice']);
  });

  it('ignores malformed unrelated mail records and rejects unknown URL IDs', () => {
    window.localStorage.setItem(`${MAIL_KEY}sent:garbled`, '{bad');
    window.localStorage.setItem(`${MAIL_KEY}draft:invalid`, '{"id":"invalid","threadId":null,"to":[],"subject":0,"body":null}');
    expect(listing('inbox')).toHaveLength(10);
    expect(listing('drafts')).toEqual([]);
    expect(() => prepareDraft({ reply: '__proto__' })).toThrow(/conversation/i);
    expect(() => prepareDraft({ draft: 'missing' })).toThrow(/draft/i);
  });
});

describe('draft lifecycle', () => {
  it('restores a partially written reply through its stable thread or draft URL after a fresh import', async () => {
    const draft = prepareDraft({ reply: 'dependencies' });
    expect(draft.to).toBe('mira.doe@northwind.com');
    expect(listing('drafts')).toHaveLength(0);
    const saved = saveDraft({ ...draft, body: 'First line\n<review> next line' });
    expect(listing('drafts', '<review>').map(row => row.id)).toEqual([saved.id]);
    vi.resetModules();
    const reloaded = await import('../src/assets/scripts/2026/mail-store.js');
    expect(reloaded.prepareDraft({ draft: saved.id })).toEqual(saved);
    expect(reloaded.prepareDraft({ reply: 'dependencies' })).toEqual(saved);
  });

  it('addresses a thread reply to the author of its latest message', () => {
    const conversation = readMail().threads.find(item => item.id === 'dependencies');
    const latest = conversation.messages[conversation.messages.length - 1];
    expect(latest.fromEmail).not.toBe(conversation.messages[0].fromEmail);
    const draft = prepareDraft({ reply: conversation.id });
    expect(draft.to).toBe(latest.fromEmail);
    sendDraft({ ...draft, body: 'Thanks for your review.' });
    expect(prepareDraft({ reply: conversation.id }).to).toBe(latest.fromEmail);
  });

  it('sends a reply once, removes its draft, and retains the original conversation and inbox status', () => {
    const draft = saveDraft({ ...prepareDraft({ reply: 'dependencies' }), body: 'Ready for review.' });
    expect(sendDraft(draft)).toBe('dependencies');
    expect(sendDraft(draft)).toBe('dependencies');
    expect(listing('sent', 'review').map(row => row.id)).toEqual(['dependencies']);
    expect(listing('drafts')).toHaveLength(0);
    expect(listing('inbox')).toHaveLength(10);
    expect(() => saveDraft(draft)).toThrow(/already been sent/);
    const thread = readMail().threads.find(item => item.id === 'dependencies');
    expect(thread.messages).toHaveLength(4);
    expect(thread.messages[3]).toMatchObject({ body: 'Ready for review.', to: draft.to, fromEmail: MAIL_USER.email, outgoing: true });
    const nextReply = prepareDraft({ reply: thread.id });
    expect(nextReply.id).not.toBe(draft.id);
    expect(nextReply.body).toBe('');
  });

  it('preserves independent unsent messages and can reply to a sent-only conversation', () => {
    const first = saveDraft(message());
    const second = saveDraft({ ...message(), subject: '', to: '', body: 'Still thinking.' });
    const threadId = sendDraft(first);
    expect(listing('drafts').map(row => row.id)).toEqual([second.id]);
    expect(listing('inbox').map(row => row.id)).not.toContain(threadId);
    expect(listing('sent').map(row => row.id)).toEqual([threadId]);
    const reply = prepareDraft({ reply: threadId });
    expect(reply).toMatchObject({ to: first.to, subject: 'Re: Launch day' });
    sendDraft({ ...reply, body: 'Following up.' });
    expect(listing('sent')).toHaveLength(1);
    expect(readMail().threads.find(item => item.id === threadId).messages.map(item => item.body)).toEqual(['Ready to go.', 'Following up.']);
  });

  it('does not send invalid recipients, empty subjects, or blank bodies', () => {
    const original = message();
    for (const fields of [{ to: 'sara@example.com, bad' }, { subject: '  ' }, { body: '\n' }]) {
      expect(() => sendDraft({ ...original, ...fields })).toThrow();
    }
    expect(listing('sent')).toHaveLength(0);
    const threadId = sendDraft({ ...original, to: ' sara@example.com, leo@example.com ' });
    expect(readMail().threads.find(item => item.id === threadId).messages[0].to).toBe('sara@example.com, leo@example.com');
  });

  it('prevents stale tabs from editing, sending or discarding a newer draft revision', () => {
    const first = prepareDraft({ reply: 'launch' });
    const second = prepareDraft({ reply: 'launch' });
    expect(first.id).toBe(second.id);
    const newest = saveDraft({ ...first, body: 'Newer text' });
    for (const action of [saveDraft, sendDraft, discardDraft]) {
      expect(() => action({ ...second, body: 'Stale text' })).toThrow(/another tab/);
    }
    expect(prepareDraft({ draft: first.id })).toEqual(newest);
    discardDraft(newest);
    expect(() => saveDraft(newest)).toThrow(/discarded/);
    expect(() => sendDraft(newest)).toThrow(/discarded/);
    expect(prepareDraft({ reply: 'launch' }).id).not.toBe(first.id);
  });

  it('keeps partially saved drafts recoverable when send persistence fails', () => {
    const saved = saveDraft(message());
    const blocked = blockStorageMethod('setItem');
    expect(() => sendDraft(saved)).toThrow(/browser storage/);
    blocked.mockRestore();
    expect(prepareDraft({ draft: saved.id })).toEqual(saved);
    expect(listing('sent')).toHaveLength(0);
    expect(sendDraft(saved)).toMatch(/^t-/);
  });

  it('treats a successful send as final even if removal of the old draft body fails', () => {
    const saved = saveDraft(message());
    const blocked = blockStorageMethod('removeItem');
    const id = sendDraft(saved);
    blocked.mockRestore();
    expect(listing('drafts')).toHaveLength(0);
    expect(listing('sent')).toHaveLength(1);
    expect(sendDraft(saved)).toBe(id);
    expect(() => prepareDraft({ draft: saved.id })).toThrow(/no longer available/);
  });
});
