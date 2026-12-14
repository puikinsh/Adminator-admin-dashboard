import { afterEach, describe, expect, it, vi } from 'vitest';
import api from '../src/api-adapters.html?raw';
import templates from '../src/templates.html?raw';
import members from '../src/api/members.json';
import { initDeveloperTools } from '../src/assets/scripts/2026/developer-tools.js';
import { createResourceController } from '../src/assets/scripts/2026/resource-controller.js';
import { initResourcePage } from '../src/assets/scripts/2026/resource-page.js';
import { createTemplatePage } from '../src/assets/scripts/2026/page-templates.mjs';

const find = name => document.querySelector(`[data-dev-${name}]`);
const response = data => ({ ok: true, json: async () => data });
const selection = { resource: 'members', source: 'http', role: 'viewer' };

function mount(html) {
  const page = new DOMParser().parseFromString(html, 'text/html');
  document.body.replaceWith(page.body);
  return document.querySelector('[data-developer-page]');
}

afterEach(() => {
  vi.unstubAllGlobals();
  history.replaceState(null, '', '/');
});

describe('developer previews', () => {
  it('displays simulated states without fetching and recovers with a live response', async () => {
    const name = '<b>Amara</b>';
    const data = { items: [{ ...members.items[0], name }] };
    const fetch = vi.fn().mockResolvedValue(response(data));
    vi.stubGlobal('fetch', fetch);
    history.replaceState(null, '', '/api-adapters.html?resource=members&role=viewer&scenario=loading');
    initDeveloperTools(mount(api));
    expect(find('copy').disabled).toBe(true);
    for (const scenario of ['empty', 'error', 'denied']) {
      find('scenario').value = scenario;
      find('scenario').dispatchEvent(new Event('change'));
      expect(find('view').dataset.loadState).toBe(scenario);
      expect(location.search).toContain(`scenario=${scenario}`);
    }
    expect(fetch).not.toHaveBeenCalled();
    expect(JSON.parse(find('code').textContent).status).toBe(403);
    find('view').querySelector('button').click();
    await vi.waitFor(() => expect(find('view').dataset.loadState).toBe('success'));
    expect(location.search).not.toContain('scenario');
    expect(fetch).toHaveBeenCalledOnce();
    expect(JSON.parse(find('code').textContent)).toEqual(data);
    expect(find('code').querySelector('b')).toBeNull();
    expect(find('link').search).toBe('?resource=members&source=http&role=viewer');
    find('tab="js"').click();
    expect(find('code').textContent).toContain('canExport: false');
  });

  it('defaults unknown URL options and keeps the preview usable with restricted history', async () => {
    history.replaceState(null, '', '/templates.html?resource=constructor&role=owner&source=unsupported');
    vi.spyOn(history, 'replaceState').mockImplementation(() => { throw new DOMException('Unavailable'); });
    initDeveloperTools(mount(templates));
    await vi.waitFor(() => expect(find('view').dataset.loadState).toBe('success'));
    expect(find('link').search).toBe('?resource=orders&source=workspace&role=manager');
    vi.restoreAllMocks();
  });

  it('validates names and quotes titles with shell metacharacters as one argument', () => {
    const root = mount(templates);
    find('dialog').showModal = vi.fn();
    initDeveloperTools(root);
    find('open').click();
    find('slug').value = 'index';
    find('slug').dispatchEvent(new Event('input'));
    expect(find('copy-command').disabled).toBe(true);
    expect(find('command').textContent).toBe('');
    find('slug').value = 'weekly-review';
    find('title').value = "Team's $50 & <review>";
    find('title').dispatchEvent(new Event('input'));
    expect(find('command').textContent).toContain("--title='Team'\\''s $50 & <review>'");
    expect(find('command').children).toHaveLength(0);
    expect(JSON.parse(find('manifest').textContent).text).toBe(find('title').value);
    expect(find('download').disabled).toBe(false);
  });
});

describe('generated resource pages', () => {
  it('aborts stale requests when the user changes source and ignores late results', async () => {
    let finish;
    const fetch = vi.fn(() => new Promise(resolve => { finish = resolve; }));
    vi.stubGlobal('fetch', fetch);
    const host = document.createElement('div');
    const onState = vi.fn();
    const controller = createResourceController(host, { onState });
    const first = controller.load(selection);
    expect(host.getAttribute('aria-busy')).toBe('true');
    await controller.load({ ...selection, resource: 'tasks', source: 'workspace' });
    expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
    finish(response(members));
    await first;
    expect(host.querySelector('[data-resource-view="tasks"]')).toBeTruthy();
    expect(onState.mock.calls.map(([result]) => result.state)).toEqual(['loading', 'loading', 'success']);
    expect(host.getAttribute('aria-busy')).toBe('false');
  });

  it('denies unknown roles before contacting the API', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const host = document.createElement('div');
    await createResourceController(host).load({ ...selection, role: 'invalid' });
    expect(host.dataset.loadState).toBe('denied');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('uses the configured directory and preserves viewer mode on retry and refresh', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 401 })
      .mockResolvedValueOnce(response(members))
      .mockResolvedValueOnce(response({ items: [] }));
    vi.stubGlobal('fetch', fetch);
    mount(createTemplatePage({ ...selection, slug: 'support-team', title: 'Support team' }));
    const host = document.querySelector('[data-resource-page]');
    const refresh = document.querySelector('[data-resource-refresh]');
    host.dataset.baseUrl = '/service/v1/';
    const dispose = initResourcePage(host);
    await vi.waitFor(() => expect(host.dataset.loadState).toBe('denied'));
    expect(fetch.mock.calls[0][0]).toBe(`${location.origin}/service/v1/members.json`);
    host.querySelector('button').click();
    await vi.waitFor(() => expect(host.dataset.loadState).toBe('success'));
    expect(host.querySelector('[data-resource-export]')).toBeNull();
    refresh.click();
    await vi.waitFor(() => expect(host.dataset.loadState).toBe('empty'));
    dispose();
    refresh.click();
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});
