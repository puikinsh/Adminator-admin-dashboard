/**
 * Command palette (⌘K / Ctrl+K).
 *
 * Builds a searchable modal of every NAV item plus a few global actions
 * (toggle theme, view docs/repo). Opens via:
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

import { NAV } from './Shell.js';

const PANEL_HTML = `
  <div class="palette-modal" role="dialog" aria-modal="true" aria-label="Command palette">
    <div class="palette-input-row">
      <svg viewBox="0 0 24 24" class="palette-icon" aria-hidden="true">
        <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/>
        <path d="m21 21-4.3-4.3" fill="none" stroke="currentColor" stroke-width="2"/>
      </svg>
      <input class="palette-input" type="text" placeholder="Search pages, actions…" role="combobox" aria-label="Search pages and actions" aria-expanded="true" aria-controls="palette-results" autocomplete="off" spellcheck="false">
      <button type="button" class="palette-esc" aria-label="Close search">esc</button>
    </div>
    <div id="palette-results" class="palette-results" role="listbox" aria-label="Search results"></div>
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
  pinButton.textContent = pins.has(currentPage?.key) ? 'Unpin this page' : 'Pin this page';
}

function toggleCurrentPin() {
  if (!currentPage) return;
  const key = pinPrefix + currentPage.key;
  const status = modal.querySelector('.palette-status');
  try {
    if (localStorage.getItem(key) === '1') localStorage.removeItem(key);
    else localStorage.setItem(key, '1');
  } catch {
    status.textContent = 'This browser could not save your page pins.';
    return;
  }
  readPins();
  updatePinButton();
  update(input.value);
  status.textContent = pins.has(currentPage.key) ? `${currentPage.label} pinned.` : `${currentPage.label} unpinned.`;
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
          section: section.label,
          href: item.href,
          icon: item.icon,
        });
      }
    }
  }

  // Static actions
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
      const root = document.documentElement;
      const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('dash26-theme', next); } catch { /* no localStorage */ }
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
  items.push({
    kind: 'link',
    label: 'Documentation',
    section: 'External',
    href: 'https://puikinsh.github.io/Adminator-admin-dashboard/',
    target: '_blank',
    icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
  });

  return items;
}

function score(item, query) {
  if (!query) return 1;
  const q = query.toLowerCase();
  const label = item.label.toLowerCase();
  if (label === q) return 100;
  if (label.startsWith(q)) return 50;
  if (label.includes(q)) return 20;
  if (item.section.toLowerCase().includes(q)) return 5;
  return 0;
}

function renderResults() {
  resultsEl.innerHTML = filtered.length === 0
    ? '<div class="palette-empty">No results</div>'
    : filtered.map((item, i) => `
      <div class="palette-result${i === cursor ? ' is-selected' : ''}" role="option" id="palette-option-${i}" data-index="${i}" aria-selected="${i === cursor}">
        <span class="palette-result-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">${item.icon || ''}</svg></span>
        <span class="palette-result-label">${item.label}</span>
        <span class="palette-result-section">${pins.has(item.key) ? 'Pinned' : item.section}</span>
      </div>
    `).join('');
  if (filtered[cursor]) input.setAttribute('aria-activedescendant', `palette-option-${cursor}`);
  else input.removeAttribute('aria-activedescendant');
}

function update(query) {
  filtered = allItems
    .map((item) => ({ item, s: score(item, query) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || Number(pins.has(b.item.key)) - Number(pins.has(a.item.key)))
    .slice(0, 12)
    .map((x) => x.item);
  cursor = 0;
  renderResults();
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
  document.body.appendChild(backdrop);
  modal = backdrop.querySelector('.palette-modal');
  input = backdrop.querySelector('.palette-input');
  resultsEl = backdrop.querySelector('.palette-results');
  pinButton = modal.querySelector('.palette-pin');
  pinButton.addEventListener('click', toggleCurrentPin);
  modal.querySelector('.palette-esc').addEventListener('click', close);
  modal.addEventListener('keydown', event => {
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
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      cursor = Math.min(cursor + 1, filtered.length - 1);
      renderResults();
      scrollCursorIntoView();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      cursor = Math.max(cursor - 1, 0);
      renderResults();
      scrollCursorIntoView();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      activate(filtered[cursor]);
    }
  });
  resultsEl.addEventListener('click', (e) => {
    const row = e.target.closest('.palette-result');
    if (row) activate(filtered[Number(row.getAttribute('data-index'))]);
  });
}

function scrollCursorIntoView() {
  const sel = resultsEl.querySelector('.palette-result.is-selected');
  if (sel && typeof sel.scrollIntoView === 'function') {
    sel.scrollIntoView({ block: 'nearest' });
  }
}

export function open(trigger = document.activeElement) {
  ensureMounted();
  if (allItems.length === 0) allItems = buildItems();
  returnFocus = trigger;
  currentPage = allItems.find(item => item.key && item.key === document.body.dataset.active);
  readPins();
  updatePinButton();
  modal.querySelector('.palette-status').textContent = '';
  input.value = '';
  update('');
  document.body.classList.add('has-palette-open');
  input.focus();
}

export function close() {
  if (!isOpen()) return;
  document.body.classList.remove('has-palette-open');
  if (returnFocus?.isConnected) returnFocus.focus();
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
    if (!isOpen() || (event.key !== null && !event.key.startsWith(pinPrefix))) return;
    readPins();
    updatePinButton();
    update(input.value);
    modal.querySelector('.palette-status').textContent = '';
  });

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-palette-open]');
    if (trigger) {
      e.preventDefault();
      open(trigger);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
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
