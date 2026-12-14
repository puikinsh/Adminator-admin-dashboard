import { t } from './i18n.js';
import { AdapterError, createHttpAdapter, createWorkspaceAdapter } from './resource-adapters.js';
import { renderResourceView } from './resource-view.js';

const states = {
  loading: ['Loading records…', ''],
  empty: ['No records yet', 'The data source returned an empty list.'],
  denied: ['Access denied', 'This account does not have permission to view these records.'],
  error: ['Could not load records', 'Check the connection and try again.'],
};

function renderState(host, state, message, retry, simulated) {
  const panel = document.createElement('div');
  panel.className = 'card resource-state';
  const heading = document.createElement('h2');
  heading.className = 'card-title';
  heading.textContent = t(states[state][0]);
  const description = document.createElement('p');
  description.textContent = t(message || states[state][1]);
  panel.setAttribute('role', state === 'error' ? 'alert' : 'status');
  panel.append(heading, description);
  if (state === 'loading') {
    const skeleton = document.createElement('div');
    skeleton.className = 'resource-loading';
    skeleton.setAttribute('aria-hidden', 'true');
    skeleton.append(...Array.from({ length: 3 }, () => document.createElement('i')));
    panel.append(skeleton);
  }
  if (state !== 'loading' || simulated) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn--ghost';
    button.textContent = t(simulated ? 'Load live data' : 'Try again');
    button.addEventListener('click', retry);
    panel.append(button);
  }
  host.replaceChildren(panel);
}

// A request owns the view only until the next selection, refresh or disposal.
// Scenarios exercise the same UI without contacting a server.
export function createResourceController(host, { onState, onRecover } = {}) {
  let pending;
  function cancel() {
    pending?.abort();
  }

  async function load(options) {
    cancel();
    pending = new AbortController();
    const { signal } = pending;
    const { resource, source, role, baseUrl, scenario = 'live' } = options;
    const simulated = scenario !== 'live';
    function retry() {
      if (simulated) onRecover?.();
      else load(options);
    }
    function display(state, rows = [], message = '', status = 0) {
      if (signal.aborted) return;
      host.dataset.loadState = state;
      host.setAttribute('aria-busy', String(state === 'loading' && !simulated));
      if (state === 'success') renderResourceView(host, { resource, rows, canExport: role === 'manager' });
      else renderState(host, state, message, retry, simulated);
      onState?.({ state, rows, message, status, simulated });
    }

    if (!['manager', 'viewer'].includes(role) || scenario === 'denied') return display('denied', [], states.denied[1], 403);
    if (scenario === 'empty') return display('empty');
    if (scenario === 'error') return display('error', [], 'The service is temporarily unavailable.', 503);
    if (scenario === 'loading') return display('loading', [], 'This preview stays here until you load live data.');
    display('loading');
    let rows;
    try {
      if (!['workspace', 'http'].includes(source)) throw new AdapterError('Choose a supported source.');
      const adapter = source === 'http' ? createHttpAdapter({ baseUrl }) : createWorkspaceAdapter();
      rows = await adapter.list(resource, { signal });
    } catch (error) {
      if (signal.aborted) return;
      const denied = [401, 403].includes(error.status);
      const message = error instanceof AdapterError ? error.message : states.error[1];
      return display(denied ? 'denied' : 'error', [], message, error.status);
    }
    display(rows.length ? 'success' : 'empty', rows);
  }

  return { load, cancel };
}
