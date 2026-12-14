/**
 * Command palette (⌘K / Ctrl+K).
 *
 * Pages and actions are available immediately. Workspace records are loaded
 * after the user enters two characters. Opens via:
 *   - Click on any [data-palette-open] element (the topbar .cmd button)
 *   - Cmd/Ctrl + K keyboard shortcut, anywhere on the page
 *   - "/" keypress when no input is focused
 *
 * Closes via:
 *   - Esc
 *   - Click outside the panel
 *   - Selecting a result (Enter or click)
 *
 * Keyboard navigation: ↑ / ↓ to move, Enter to select.
 *
 * The palette renders into <body> the first time it's opened, then re-uses
 * that DOM node. Page pins are saved in this browser.
 */

import { toggleTheme } from './appearance.mjs';
import { NAV } from './Shell.js';
import { localize, t } from './i18n.js';

const PANEL_HTML = `
  <div class="palette-modal" role="dialog" aria-modal="true" aria-label="Command palette">
    <div class="palette-input-row">
      <svg viewBox="0 0 24 24" class="palette-icon" aria-hidden="true">
        <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/>
        <path d="m21 21-4.3-4.3" fill="none" stroke="currentColor" stroke-width="2"/>
      </svg>
      <input class="palette-input" type="search" placeholder="Search workspace" enterkeyhint="go" role="combobox" aria-label="Search workspace" aria-autocomplete="list" aria-describedby="palette-scope" aria-expanded="true" aria-controls="palette-results" autocomplete="off" spellcheck="false">
      <button type="button" class="palette-esc" aria-label="Close search">esc</button>
    </div>
    <p id="palette-scope" class="palette-scope">Pages, actions, orders, invoices, mail, chat, analyst conversations, members, projects, tasks and events</p>
    <div id="palette-results" class="palette-results" role="listbox" aria-label="Search results"></div>
    <p class="palette-empty" role="status"></p>
    <p class="palette-status" role="status"></p>
    <div class="palette-foot">
      <button class="palette-pin" type="button" hidden>Pin this page</button>
      <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
      <span><kbd>↵</kbd> select</span>
      <span><kbd>esc</kbd> close</span>
    </div>
  </div>
`;

let backdrop = null;
let modal = null;
let input = null;
let resultsEl = null;
let allItems = [];
let filtered = [];
let cursor = 0;
let returnFocus;
let pinButton;
let currentPage;
let searchTimer;
let searchVersion = 0;
let submitWhenReady = false;
const groupIcons = { Invoices: 'billing', Projects: 'projects', Tasks: 'projects', Analyst: 'analyst', Orders: 'sales', Mail: 'email', Chat: 'chat', Members: 'workspace', Events: 'calendar' };
const pinPrefix = 'adminator-palette-pin:';
const pins = new Set();

function readPins() {
  pins.clear();
  try {
    for (const item of allItems) {
      if (item.key && localStorage.getItem(pinPrefix + item.key) === '1') pins.add(item.key);
    }
  } catch { /* Search also works when browser storage is unavailable. */ }
}

function updatePinButton() {
  pinButton.hidden = !currentPage;
  pinButton.textContent = t(pins.has(currentPage?.key) ? 'Unpin this page' : 'Pin this page');
}

function toggleCurrentPin() {
  if (!currentPage) return;
  const key = pinPrefix + currentPage.key;
  const status = modal.querySelector('.palette-status');
  try {
    if (localStorage.getItem(key) === '1') localStorage.removeItem(key);
    else localStorage.setItem(key, '1');
  } catch {
    status.textContent = t('This browser could not save your page pins.');
    return;
  }
  readPins();
  updatePinButton();
  update(input.value);
  status.textContent = t(pins.has(currentPage.key) ? '{page} pinned.' : '{page} unpinned.', { page: currentPage.label });
}

function buildItems() {
  // Flatten the NAV manifest into a single list of selectable rows.
  const items = [];

  for (const section of NAV) {
    for (const item of section.items) {
      if (item.children) {
        for (const child of item.children) {
          items.push({
            kind: 'page',
            label: child.text,
            key: child.key,
            section: `${section.label} › ${item.text}`,
            href: child.href,
            icon: item.icon,
          });
        }
      } else if (item.href && item.href !== '#') {
        items.push({
          kind: 'page',
          label: item.text,
          key: item.href.endsWith('.html') ? item.key : undefined,
          target: /^https?:/.test(item.href) ? '_blank' : undefined,
          section: section.label,
          href: item.href,
          icon: item.icon,
        });
      }
    }
  }

  // Static actions
  items.push({
    kind: 'link',
    label: 'Customize dashboard',
    section: 'Action',
    href: 'index.html#customize',
    icon: '<path d="M3 7h3m4 0h11M3 17h11m4 0h3"/><circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="17" r="2.5"/>',
  });
  items.push({
    kind: 'action',
    label: 'Toggle theme (light / dark)',
    section: 'Action',
    action: () => {
      const toggle = document.getElementById('themeToggle');
      if (toggle) {
        toggle.click();
        return;
      }
      toggleTheme();
    },
    icon: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
  });
  items.push({
    kind: 'link',
    label: 'View on GitHub',
    section: 'External',
    href: 'https://github.com/puikinsh/Adminator-admin-dashboard',
    target: '_blank',
    icon: '<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>',
  });

  return items.map(item => ({
    ...item, original: item.label, label: t(item.label),
    section: item.section.split(' › ').map(label => t(label)).join(' › '),
  }));
}

function score(item, query) {
  if (!query) return 1;
  const q = query.toLowerCase();
  const label = item.label.toLowerCase();
  if (label === q) return 100;
  if (label.startsWith(q)) return 50;
  if (label.includes(q)) return 20;
  if (item.original?.toLowerCase().includes(q)) return 8;
  if (item.section.toLowerCase().includes(q)) return 5;
  return 0;
}

function renderRow(item, index) {
  const row = document.createElement('div');
  row.className = 'palette-result';
  row.id = `palette-option-${index}`;
  row.dataset.index = index;
  row.setAttribute('role', 'option');
  row.setAttribute('aria-selected', 'false');

  // Icons come only from the static manifest. Names and snippets can be
  // written by the user, so keep them out of the HTML template.
  let icon = item.icon;
  if (item.group) {
    row.dataset.group = item.group;
    icon = allItems.find(page => page.key === groupIcons[item.group])?.icon;
    if (item.group === 'Tasks') icon = '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m7 12 3 3 7-7"/>';
  }
  row.innerHTML = `
    <span class="palette-result-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">${icon}</svg></span>
    <span class="palette-result-copy"><span class="palette-result-label"></span></span>
    <span class="palette-result-section"></span>`;
  row.querySelector('.palette-result-label').textContent = item.label;
  row.querySelector('.palette-result-section').textContent = pins.has(item.key) ? t('Pinned') : (item.group ? t(item.group) : item.section);
  if (item.detail) {
    const detail = document.createElement('span');
    detail.className = 'palette-result-detail';
    detail.textContent = item.detail;
    row.querySelector('.palette-result-copy').append(detail);
  }
  return row;
}

function selectRow(index) {
  const previous = resultsEl.children[cursor];
  previous?.classList.remove('is-selected');
  previous?.setAttribute('aria-selected', 'false');
  cursor = Math.max(0, Math.min(index, filtered.length - 1));
  const row = resultsEl.children[cursor];
  if (!row) {
    input.removeAttribute('aria-activedescendant');
    return;
  }
  row.classList.add('is-selected');
  row.setAttribute('aria-selected', 'true');
  input.setAttribute('aria-activedescendant', row.id);
}

function renderResults(items, { busy = false, preserve = false, error = '' } = {}) {
  const selected = preserve && filtered[cursor];
  const scroll = preserve ? resultsEl.scrollTop : 0;
  filtered = items;
  resultsEl.replaceChildren(...items.map(renderRow));
  resultsEl.setAttribute('aria-busy', String(busy));
  resultsEl.hidden = !items.length;
  input.setAttribute('aria-expanded', String(Boolean(items.length)));
  selectRow(selected ? items.findIndex(item => item.href === selected.href) : 0);
  resultsEl.scrollTop = scroll;
  const empty = modal.querySelector('.palette-empty');
  empty.textContent = items.length ? '' : t(error || (busy ? 'Searching workspace…' : 'No results'));
  if (error && items.length) modal.querySelector('.palette-status').textContent = error;
}

function update(rawQuery, refresh = false) {
  clearTimeout(searchTimer);
  const version = ++searchVersion;
  submitWhenReady = false;
  const query = rawQuery.trim();
  const searchRecords = /\S.*\S/.test(query);
  modal.querySelector('.palette-scope').hidden = Boolean(query);
  modal.querySelector('.palette-status').textContent = '';
  const pages = allItems
    .map(item => ({ item, s: score(item, query) }))
    .filter(x => x.s > 0)
    .sort((a, b) => b.s - a.s || Number(pins.has(b.item.key)) - Number(pins.has(a.item.key)))
    .map(x => x.item);

  if (!refresh || !searchRecords) renderResults(pages, { busy: searchRecords });
  if (!searchRecords) return;
  // Do not block page shortcuts while the search chunk is in flight.
  // Ignore responses for an earlier query or a dismissed palette.
  searchTimer = setTimeout(async () => {
    try {
      const { searchWorkspace } = await import(/* webpackChunkName: "workspace-search" */ './workspace-search.js');
      if (version !== searchVersion) return;
      const records = searchWorkspace(query);
      renderResults([...pages, ...records], { preserve: true });
    } catch {
      if (version !== searchVersion) return;
      renderResults(pages, { preserve: true, error: 'Workspace search unavailable. Try typing again.' });
    }
    if (submitWhenReady && document.activeElement === input) activate(filtered[cursor]);
  }, 100);
}

function activate(item) {
  if (!item) return;
  close();
  if (item.kind === 'action' && typeof item.action === 'function') {
    item.action();
  } else if (item.href) {
    if (item.target === '_blank') {
      window.open(item.href, '_blank', 'noopener');
    } else {
      const reportContext = item.href === 'analyst.html' && document.querySelector('[data-analyst-open]');
      window.location.href = reportContext ? reportContext.href : item.href;
    }
  }
}

function ensureMounted() {
  // If the cached modal was removed from the DOM (e.g. by a test or by code
  // that wipes <body>), drop the stale refs and remount.
  if (modal && !document.contains(modal)) {
    modal = null; backdrop = null; input = null; resultsEl = null;
  }
  if (modal) return;
  backdrop = document.createElement('div');
  backdrop.className = 'palette-backdrop';
  backdrop.innerHTML = PANEL_HTML;
  localize(backdrop);
  document.body.appendChild(backdrop);
  modal = backdrop.querySelector('.palette-modal');
  input = backdrop.querySelector('.palette-input');
  resultsEl = backdrop.querySelector('.palette-results');
  pinButton = modal.querySelector('.palette-pin');
  pinButton.addEventListener('click', toggleCurrentPin);
  modal.querySelector('.palette-esc').addEventListener('click', close);
  modal.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab') {
      const last = pinButton.hidden ? modal.querySelector('.palette-esc') : pinButton;
      if (event.shiftKey && document.activeElement === input) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        input.focus();
      }
    }
  });

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  input.addEventListener('input', () => update(input.value));
  input.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selectRow(cursor + (e.key === 'ArrowDown' ? 1 : -1));
      resultsEl.children[cursor]?.scrollIntoView?.({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[cursor]) activate(filtered[cursor]);
      else submitWhenReady = resultsEl.getAttribute('aria-busy') === 'true';
    }
  });
  input.addEventListener('blur', () => { submitWhenReady = false; });
  resultsEl.addEventListener('click', (e) => {
    const row = e.target.closest('.palette-result');
    if (row) activate(filtered[Number(row.getAttribute('data-index'))]);
  });
}

export function open(trigger = document.activeElement) {
  ensureMounted();
  if (allItems.length === 0) allItems = buildItems();
  returnFocus = trigger;
  currentPage = allItems.find(item => item.key && item.key === document.body.dataset.active);
  readPins();
  updatePinButton();
  input.value = '';
  update('');
  document.body.classList.add('has-palette-open');
  input.focus();
}

export function close() {
  if (!isOpen()) return;
  clearTimeout(searchTimer);
  searchVersion++;
  document.body.classList.remove('has-palette-open');
  input.value = '';
  resultsEl.replaceChildren();
  filtered = [];
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
}

export function isOpen() {
  return document.body.classList.contains('has-palette-open');
}

let _initialized = false;

export function initPalette() {
  // Guard against being called twice (e.g. when init runs on both
  // DOMContentLoaded and on a manual re-init after hot reload). Without
  // this, every keydown handler runs N times, which causes Cmd+K to net-no-op
  // on the second invocation.
  if (_initialized) return;
  _initialized = true;

  window.addEventListener('storage', event => {
    if (!isOpen()) return;
    if (event.key === null || event.key.startsWith(pinPrefix)) {
      readPins();
      updatePinButton();
      update(input.value);
    } else if (event.key.startsWith('adminator-') && input.value.trim().length >= 2) {
      update(input.value, true);
    }
  });

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-palette-open]');
    if (trigger) {
      e.preventDefault();
      open(trigger);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open], body.has-drawer-open')) return;
    // Cmd+K (Mac) / Ctrl+K (Windows/Linux): open from anywhere
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      isOpen() ? close() : open();
      return;
    }
    // Slash: open when no input is focused
    if (e.key === '/' && !isOpen()) {
      const tag = document.activeElement && document.activeElement.tagName;
      const editable = document.activeElement && document.activeElement.isContentEditable;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !editable) {
        e.preventDefault();
        open();
      }
    }
  });
}
