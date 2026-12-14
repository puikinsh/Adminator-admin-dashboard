import { getLocale } from './locale-format.mjs';
import { t } from './i18n.js';
import '../../styles/2026/_developer-tools.scss';
import { NAV } from './Shell.js';
import { createResourceController } from './resource-controller.js';
import { createTemplatePage, templates, validatePageOptions } from './page-templates.mjs';

const existing = new Set(NAV.flatMap(section => section.items.flatMap(item =>
  (item.children || [item]).map(link => link.href)
)));

async function copyText(text, feedback, message) {
  feedback.replaceChildren();
  try {
    await navigator.clipboard.writeText(text);
    feedback.textContent = t(message);
  } catch {
    const field = document.createElement('textarea');
    field.className = 'textarea mono';
    field.rows = 4;
    field.readOnly = true;
    field.setAttribute('aria-label', 'Text to copy');
    field.value = text;
    feedback.append(t('Copy the selected text.'), field);
    field.select();
  }
}

function templateDialog(find, getSelection) {
  const dialog = find('dialog');
  const title = find('title');
  const slug = find('slug');
  const feedback = find('feedback');
  const command = find('command');
  const manifest = find('manifest');
  const actions = [find('copy-command'), find('copy-html'), find('download')];
  let page;

  function update() {
    feedback.replaceChildren();
    try {
      page = validatePageOptions({ ...getSelection(), title: title.value, slug: slug.value });
      if (existing.has(`${page.slug}.html`)) throw new Error('This page already exists. Choose a different slug.');
      const quoted = page.title.replaceAll("'", "'\\''");
      command.textContent = `npm run create:page -- ${page.slug} --template ${page.resource} --source ${page.source} --role ${page.role} --title='${quoted}'`;
      manifest.textContent = JSON.stringify({ key: page.slug, text: page.title, resource: page.resource });
      find('error').textContent = '';
    } catch (error) {
      page = null;
      command.textContent = '';
      manifest.textContent = '';
      find('error').textContent = t(error.message);
    }
    for (const action of actions) action.disabled = !page;
  }

  find('open').disabled = false;
  find('open').addEventListener('click', () => {
    const { resource, source, role } = getSelection();
    const template = templates[resource];
    title.value = t(template.title);
    slug.value = template.slug;
    find('summary').textContent = `${t(template.title)} · ${t(source === 'http' ? 'HTTP JSON' : 'Workspace')} · ${t(role === 'manager' ? 'Manager' : 'Viewer')}`;
    update();
    dialog.showModal();
    title.select();
  });
  find('close').addEventListener('click', () => dialog.close());
  title.addEventListener('input', update);
  slug.addEventListener('input', update);
  find('copy-command').addEventListener('click', () => copyText(command.textContent, feedback, 'Command copied.'));
  find('copy-html').addEventListener('click', () => copyText(createTemplatePage(page), feedback, 'HTML copied.'));
  find('download').addEventListener('click', () => {
    const file = new Blob([createTemplatePage(page)], { type: 'text/html;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `${page.slug}.html`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
}

function exampleCode({ resource, source, role }) {
  const http = source === 'http';
  const factory = http ? 'createHttpAdapter' : 'createWorkspaceAdapter';
  const options = http ? "{ baseUrl: './api/' }" : '';
  return `// In src/assets/scripts/2026/, with <div data-results></div> on the page.
import '../../styles/2026/_resource-page.scss';
import { ${factory} } from './resource-adapters.js';
import { renderResourceView } from './resource-view.js';

const adapter = ${factory}(${options});
const host = document.querySelector('[data-results]');

async function load() {
  host.textContent = 'Loading…';
  try {
    const rows = await adapter.list('${resource}');
    if (rows.length) {
      renderResourceView(host, {
        resource: '${resource}', rows, canExport: ${role === 'manager'},
      });
    } else {
      host.textContent = 'No records yet.';
    }
  } catch (error) {
    host.textContent = error.message;
  }
}

if (host) load();`;
}

// Color the JSON tokens without treating record values as HTML.
function showJSON(code, value) {
  const output = document.createDocumentFragment();
  for (const part of JSON.stringify(value, null, 2).split(/("(?:[^"\\]|\\.)*":?|\b\d+\b)/g)) {
    if (part.startsWith('"') || /^\d+$/.test(part)) {
      const node = document.createElement('span');
      node.className = part.endsWith(':') ? 'dev-key' : part.startsWith('"') ? 'dev-string' : 'dev-number';
      node.textContent = part;
      output.append(node);
    } else output.append(part);
  }
  code.replaceChildren(output);
}

function inspector(find, root, selection) {
  const code = find('code');
  const copy = find('copy');
  const status = find('status');
  const feedback = find('feedback');
  const tabs = root.querySelectorAll('[data-dev-tab]');
  let format = 'json';
  let response;

  function render() {
    feedback.replaceChildren();
    for (const button of tabs) button.setAttribute('aria-pressed', String(button.dataset.devTab === format));
    copy.querySelector('span').textContent = t(format === 'json' ? 'Copy JSON' : 'Copy JS');
    copy.disabled = format === 'json' && !response;
    if (format === 'js') code.textContent = exampleCode(selection());
    else if (response) showJSON(code, response);
    else code.textContent = t('Waiting for records…');
    code.parentElement.scrollTop = 0;
    code.parentElement.scrollLeft = 0;
  }
  for (const button of tabs) {
    button.addEventListener('click', () => {
      format = button.dataset.devTab;
      render();
    });
  }
  copy.addEventListener('click', () => copyText(code.textContent, feedback, format === 'json' ? 'JSON copied.' : 'JavaScript copied.'));

  return ({ state, rows, message, status: httpStatus, simulated }) => {
    const { resource, source, role } = selection();
    const http = source === 'http';
    find('method').textContent = http ? 'GET' : 'LOCAL';
    find('path').textContent = http ? `./api/${resource}.json` : `workspace.list('${resource}')`;
    find('caption').textContent = t(role === 'manager' ? 'Manager · View and export CSV' : 'Viewer · Read only');
    find('hint').textContent = t(simulated
      ? 'This simulated response skips the request. Run again to load live data.'
      : 'Roles change the preview controls. Enforce access on your server.');
    const label = { success: 'Success', empty: 'Empty', loading: 'Loading', error: 'Request failed', denied: 'Access denied' }[state];
    const count = t(rows.length === 1 ? '{count} record' : '{count} records', { count: rows.length.toLocaleString(getLocale()) });
    status.dataset.state = state;
    status.textContent = [simulated ? t('Simulated') : '', httpStatus || '', t(label), ['success', 'empty'].includes(state) ? count : '']
      .filter(Boolean).join(' · ');
    if (state === 'loading') response = null;
    else if (state === 'error' || state === 'denied') response = { error: message, ...(httpStatus ? { status: httpStatus } : {}) };
    else response = { items: rows };
    render();
  };
}

export function initDeveloperTools(root) {
  if (!root || root.dataset.ready) return;
  const find = name => root.querySelector(`[data-dev-${name}]`);
  const api = root.dataset.developerPage === 'api-adapters';
  const params = new URLSearchParams(location.search);
  const resources = root.querySelectorAll('[name="resource"]');
  const resource = Object.hasOwn(templates, params.get('resource')) ? params.get('resource') : 'orders';
  for (const radio of resources) radio.checked = radio.value === resource;
  if (api) find('resource').value = resource;
  function select(name, fallback) {
    const control = find(name);
    control.value = params.get(name) || fallback;
    if (!control.value) control.value = fallback;
  }
  select('source', api ? 'http' : 'workspace');
  select('role', 'manager');
  if (api) select('scenario', 'live');

  function selection() {
    return {
      resource: api ? find('resource').value : root.querySelector('[name="resource"]:checked').value,
      source: find('source').value,
      role: find('role').value,
    };
  }
  function runLive() {
    find('scenario').value = 'live';
    refresh();
  }
  const controller = createResourceController(find('view'), {
    onState: api ? inspector(find, root, selection) : undefined,
    onRecover: runLive,
  });
  function refresh() {
    const config = selection();
    const scenario = api ? find('scenario').value : 'live';
    const query = new URLSearchParams(config);
    find('link').href = `${api ? 'templates' : 'api-adapters'}.html?${query}`;
    if (scenario !== 'live') query.set('scenario', scenario);
    if (location.search !== `?${query}`) {
      try {
        history.replaceState(history.state, '', `?${query}${location.hash}`);
      } catch {
        // Keep loading the selected data if browser history is restricted.
      }
    }
    controller.load({ ...config, scenario });
  }

  const controls = [find('source'), find('role'), ...resources];
  if (api) {
    controls.push(find('resource'), find('scenario'));
    find('run').addEventListener('click', runLive);
  } else templateDialog(find, selection);
  for (const control of controls) control.addEventListener('change', refresh);
  root.dataset.ready = 'true';
  refresh();
  return controller.cancel;
}
