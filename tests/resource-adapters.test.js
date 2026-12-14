import { afterEach, describe, expect, it, vi } from 'vitest';
import orders from '../src/api/orders.json';
import tasks from '../src/api/tasks.json';
import members from '../src/api/members.json';
import { AdapterError, createHttpAdapter, createWorkspaceAdapter } from '../src/assets/scripts/2026/resource-adapters.js';
import { getReport } from '../src/assets/scripts/2026/sales-data.mjs';
import { saveProject } from '../src/assets/scripts/2026/project-store.js';
import { saveTask } from '../src/assets/scripts/2026/task-store.js';
import { inviteMember } from '../src/assets/scripts/2026/workspace-store.js';

const response = body => ({ ok: true, json: async () => body });
const samples = { orders, tasks, members };

afterEach(() => {
  vi.useRealTimers();
  history.replaceState(null, '', '/');
});

describe('resource adapters', () => {
  it.each(Object.keys(samples))('returns %s with the same public fields from the API example and workspace', async resource => {
    const sample = samples[resource];
    const fields = Object.keys(sample.items[0]);
    const api = createHttpAdapter({ fetchImpl: async () => response(sample) });
    const data = await api.list(resource);
    expect(data).toEqual(sample.items);
    expect(data[0]).not.toBe(sample.items[0]);
    const local = await createWorkspaceAdapter().list(resource);
    expect(local.length).toBeGreaterThan(0);
    for (const row of local) expect(Object.keys(row)).toEqual(fields);
  });

  it('uses the sales report totals and channel labels without exposing mutable source rows', async () => {
    const adapter = createWorkspaceAdapter();
    const rows = await adapter.list('orders');
    expect(rows.reduce((total, item) => total + item.amountCents, 0)).toEqual(getReport().revenueCents);
    expect(rows.some(row => row.channel === 'Online store')).toBe(true);
    rows[0].customer = 'Changed locally';
    expect((await adapter.list('orders'))[0].customer).not.toBe('Changed locally');
  });

  it('reads current members, project names, assignees and completion status each time', async () => {
    const adapter = createWorkspaceAdapter();
    const initial = await adapter.list('members');
    inviteMember({ email: 'ira@example.org' });
    const updated = await adapter.list('members');
    expect(updated).toHaveLength(initial.length + 1);
    expect(updated[0]).toMatchObject({ department: '', email: 'ira@example.org', status: 'pending' });
    const personal = (await adapter.list('tasks')).find(row => row.id === 'task-expenses');
    expect(personal).toMatchObject({ project: 'Personal tasks', stage: 'done' });
    const project = saveProject(null, { name: 'Roadmap' });
    const task = saveTask(null, {
      title: 'Review requirements', projectId: project.id, stage: 'doing',
      dueDate: '2026-12-19', assigneeId: 'USR-1042', notes: 'Internal notes',
    });
    saveProject(project, { name: 'Roadmap review' });
    expect((await adapter.list('tasks')).find(row => row.id === task.id)).toEqual({
      id: task.id, title: 'Review requirements', project: 'Roadmap review',
      assignee: 'Sara Kim', stage: 'doing', dueDate: '2026-12-19',
    });
  });

  it('rejects unknown resources and pre-aborted requests before doing any work', async () => {
    const fetchImpl = vi.fn();
    const controller = new AbortController();
    controller.abort();
    for (const adapter of [createWorkspaceAdapter(), createHttpAdapter({ fetchImpl })]) {
      for (const resource of ['../tasks', 'constructor', ['members'], 'users']) {
        await expect(adapter.list(resource)).rejects.toBeInstanceOf(AdapterError);
      }
      await expect(adapter.list('tasks', { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('HTTP adapter', () => {
  it('resolves a same-origin GET relative to the installed template and supports a custom API directory', async () => {
    history.replaceState(null, '', '/theme/adminator/templates.html?resource=orders#preview');
    const fetchImpl = vi.fn().mockResolvedValue(response({ items: [] }));
    await expect(createHttpAdapter({ fetchImpl }).list('orders')).resolves.toEqual([]);
    expect(fetchImpl).toHaveBeenCalledWith(`${location.origin}/theme/adminator/api/orders.json`, expect.objectContaining({
      method: 'GET', mode: 'same-origin', headers: { Accept: 'application/json' }, redirect: 'error',
    }));
    await createHttpAdapter({ fetchImpl, baseUrl: '/v2' }).list('members');
    expect(fetchImpl.mock.calls[1][0]).toBe(`${location.origin}/v2/members.json`);
  });

  it('prevents credential-bearing, cross-origin or ambiguous paths and redirects', async () => {
    const fetchImpl = vi.fn();
    for (const baseUrl of [
      '', 'http://[', 'data:text/plain,abc', 'https://other.example/path', '//other.example/path',
      `${location.protocol}//name:pass@${location.host}/data`, '/api?key=abc', '/api#other',
    ]) {
      await expect(createHttpAdapter({ fetchImpl, baseUrl }).list('members')).rejects.toBeInstanceOf(AdapterError);
    }
    expect(fetchImpl).not.toHaveBeenCalled();
    fetchImpl.mockResolvedValue({ ...response(members), redirected: true });
    await expect(createHttpAdapter({ fetchImpl }).list('members')).rejects.toThrow(/redirect/);
  });

  it('keeps HTTP errors, malformed JSON and network failures distinct without disclosing response content', async () => {
    const json = vi.fn().mockRejectedValue(new SyntaxError('private body'));
    const fetchImpl = vi.fn().mockResolvedValueOnce({ ok: false, status: 403, json })
      .mockResolvedValueOnce({ ok: false, status: 503, json })
      .mockResolvedValueOnce({ ok: true, json })
      .mockRejectedValueOnce(new Error('private details'));
    const adapter = createHttpAdapter({ fetchImpl });
    await expect(adapter.list('orders')).rejects.toMatchObject({ status: 403, message: expect.stringMatching(/permission/) });
    await expect(adapter.list('orders')).rejects.toMatchObject({ status: 503, message: 'The API returned HTTP 503.' });
    expect(json).not.toHaveBeenCalled();
    await expect(adapter.list('orders')).rejects.toThrow('The API response is not valid JSON.');
    await expect(adapter.list('orders')).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/connection/) });
  });

  it('drops non-public fields and rejects a malformed list rather than silently dropping invalid rows', async () => {
    const order = orders.items[0];
    const fetchImpl = vi.fn().mockResolvedValueOnce(response({ items: [{ ...order, privateField: true }] }));
    const adapter = createHttpAdapter({ fetchImpl });
    await expect(adapter.list('orders')).resolves.toEqual([order]);
    for (const input of [[], null, {}, { items: null }, { items: [null] }, { items: [order, order] }]) {
      fetchImpl.mockResolvedValueOnce(response(input));
      await expect(adapter.list('orders')).rejects.toBeInstanceOf(AdapterError);
    }
    for (const [resource, field, invalid] of [
      ['orders', 'amountCents', 3.14], ['orders', 'date', '2026-02-29'], ['orders', 'id', ''],
      ['members', 'status', 'removed'], ['members', 'role', 'Owner'], ['members', 'email', 'not-an-email'],
      ['tasks', 'stage', 'constructor'], ['tasks', 'dueDate', '12-10-2026'], ['tasks', 'assignee', null],
    ]) {
      const [first, second] = samples[resource].items;
      fetchImpl.mockResolvedValueOnce(response({ items: [first, { ...second, [field]: invalid }] }));
      await expect(adapter.list(resource)).rejects.toThrow(`Invalid ${field} in ${resource} row 2.`);
    }
  });

  it('cancels a request in flight, times out a stalled response body and releases timers on retry', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const pending = () => new Promise(() => {});
    const fetchImpl = vi.fn().mockImplementationOnce(pending)
      .mockResolvedValueOnce({ ok: true, json: pending }).mockResolvedValueOnce(response(tasks));
    const adapter = createHttpAdapter({ fetchImpl, timeoutMs: 200 });
    const loading = adapter.list('tasks', { signal: controller.signal });
    controller.abort();
    await expect(loading).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchImpl.mock.calls[0][1].signal.aborted).toBe(true);
    const timeout = expect(adapter.list('tasks')).rejects.toThrow(/timed out/);
    await vi.advanceTimersByTimeAsync(200);
    await timeout;
    expect(fetchImpl.mock.calls[1][1].signal.aborted).toBe(true);
    await expect(adapter.list('tasks')).resolves.toEqual(tasks.items);
    expect(vi.getTimerCount()).toBe(0);
  });
});
