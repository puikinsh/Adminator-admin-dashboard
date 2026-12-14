/**
 * 2026 Shell behaviors:
 *  - theme toggle (icon swap + persistence)
 *  - dropdown open/close
 *  - sidebar nav-group expand/collapse
 *  - hero date population
 *
 * The early-paint <script> in each page head sets the initial data-theme
 * attribute to avoid a flash; this module only handles runtime toggles.
 */

import { preferences, toggleTheme } from './appearance.mjs';

const SUN_ICON  = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';
const MOON_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

function initThemeToggle() {
  const root = document.documentElement;
  const toggle = document.getElementById('themeToggle');
  function update() {
    if (toggle) toggle.innerHTML = root.dataset.theme === 'dark' ? SUN_ICON : MOON_ICON;
  }
  function restore() {
    const settings = preferences.apply();
    window.dispatchEvent(new CustomEvent('appearance-change', { detail: { settings } }));
  }

  update();
  window.addEventListener('appearance-change', update);
  window.addEventListener('storage', event => {
    if ([null, preferences.key, preferences.themeKey].includes(event.key)) restore();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) restore();
  });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', event => {
    if (root.dataset.mode === 'system') {
      root.dataset.theme = event.matches ? 'dark' : 'light';
      update();
    }
  });
  toggle?.addEventListener('click', toggleTheme);
}

function initHeroDate() {
  const el = document.getElementById('heroDate');
  if (!el) return;
  const lang = document.documentElement.lang || 'en';
  const fmt = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : lang, {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  }).format(new Date());
  if (lang !== 'en') {
    el.textContent = fmt;
    return;
  }
  const parts = fmt.replace(/,/g, '').split(' ');
  el.textContent = `${parts[0]} · ${parts[1]} ${parts[2]} · ${parts[3]}`;
}

function initNavGroups() {
  const groups = document.querySelectorAll('[data-nav-group]');
  if (!groups.length) return;
  const rail = window.matchMedia('(min-width: 720.01px) and (max-width: 1100px)');

  function setOpen(group, open) {
    group.classList.toggle('is-open', open);
    group.querySelector('[data-nav-toggle]').setAttribute('aria-expanded', String(open));
    const submenu = group.querySelector('.nav-submenu');
    if (submenu) submenu.inert = !open;
  }

  // Position the flyout beside its trigger, even when the sidebar is scrolled.
  function positionFlyout(group) {
    const rect = group.querySelector('[data-nav-toggle]').getBoundingClientRect();
    const menu = group.querySelector('.nav-submenu');
    if (!menu) return;
    const maxTop = window.innerHeight - menu.offsetHeight - 8;
    menu.style.top = `${Math.max(8, Math.min(rect.top, maxTop))}px`;
    const edge = document.documentElement.dir === 'rtl' ? document.documentElement.clientWidth - rect.left : rect.right;
    menu.style.insetInlineStart = `${edge + 10}px`;
  }

  function syncMode() {
    for (const group of groups) {
      const menu = group.querySelector('.nav-submenu');
      if (!menu) continue;
      menu.style.removeProperty('top');
      menu.style.removeProperty('inset-inline-start');
      const open = !rail.matches && Boolean(menu.querySelector('[aria-current="page"]'));
      if (!open && menu.contains(document.activeElement)) group.querySelector('[data-nav-toggle]').focus();
      setOpen(group, open);
    }
  }
  syncMode();
  rail.addEventListener('change', syncMode);

  for (const group of groups) {
    const trigger = group.querySelector('[data-nav-toggle]');
    trigger.addEventListener('click', () => {
      const open = !group.classList.contains('is-open');
      setOpen(group, open);
      if (open && rail.matches) {
        trigger.focus({ preventScroll: true });
        positionFlyout(group);
      }
    });
    group.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !group.classList.contains('is-open')) return;
      event.stopPropagation();
      setOpen(group, false);
      trigger.focus();
    });
  }

  function dismissOtherFlyouts(event) {
    if (!rail.matches) return;
    for (const group of groups) {
      if (group.classList.contains('is-open') && !group.contains(event.target)) setOpen(group, false);
    }
  }
  document.addEventListener('focusin', dismissOtherFlyouts);
  document.addEventListener('click', dismissOtherFlyouts);

  function reposition() {
    if (!rail.matches) return;
    for (const group of groups) {
      if (group.classList.contains('is-open')) positionFlyout(group);
    }
  }
  document.querySelector('.d-sidebar')?.addEventListener('scroll', reposition, { passive: true });
  window.addEventListener('resize', reposition);
}

function initDropdowns() {
  const closeAll = (except) => {
    document.querySelectorAll('.dd-wrap.is-open').forEach((w) => {
      if (w === except) return;
      w.classList.remove('is-open');
      w.querySelector('[data-dropdown]').setAttribute('aria-expanded', 'false');
    });
  };

  document.querySelectorAll('[data-dropdown]').forEach((trigger) => {
    const wrap = trigger.closest('.dd-wrap');
    if (!wrap) return;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.addEventListener('click', () => {
      const willOpen = !wrap.classList.contains('is-open');
      closeAll(wrap);
      wrap.classList.toggle('is-open', willOpen);
      trigger.setAttribute('aria-expanded', String(willOpen));
    });
  });

  document.addEventListener('focusin', event => closeAll(event.target.closest('.dd-wrap')));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.dd-wrap') || e.target.closest('.dd-menu a')) closeAll();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    document.querySelector('.dd-wrap.is-open [data-dropdown]')?.focus();
    closeAll();
  });
}

function initAccordions() {
  document.querySelectorAll('[data-accordion-trigger]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const item = trigger.closest('[data-accordion]');
      if (item) item.classList.toggle('is-open');
    });
  });
}

function initTabGroups() {
  // Tabs that opt in by sharing a [data-tab-group] container.
  // Each .tab inside gets click → toggles is-active on siblings and
  // matches a sibling .tab-panel by data-tab-target.
  document.querySelectorAll('[data-tab-group]').forEach((group) => {
    const tabs = group.querySelectorAll('.tab');
    const panels = group.querySelectorAll('.tab-panel');
    tabs.forEach((tab) => {
      tab.addEventListener('click', (e) => {
        e.preventDefault();
        const target = tab.getAttribute('data-tab-target');
        tabs.forEach((t) => t.classList.toggle('is-active', t === tab));
        panels.forEach((p) => p.classList.toggle('is-active', p.getAttribute('data-tab-id') === target));
      });
    });
  });
}

function initMobileDrawer() {
  const sidebar = document.querySelector('.d-sidebar');
  const trigger = document.querySelector('[data-drawer-open]');
  if (!sidebar || !trigger) return;
  const main = trigger.closest('.main');
  const mobile = window.matchMedia('(max-width: 720px)');
  const closeButton = sidebar.querySelector('[data-drawer-close]');
  const backdrop = document.createElement('div');
  backdrop.className = 'drawer-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  document.body.appendChild(backdrop);

  function setOpen(open) {
    document.body.classList.toggle('has-drawer-open', open);
    trigger.setAttribute('aria-expanded', String(open));
    sidebar.inert = mobile.matches && !open;
    if (main) main.inert = open;
  }

  function closeDrawer() {
    setOpen(false);
    trigger.focus({ preventScroll: true });
  }

  setOpen(false);
  mobile.addEventListener('change', () => {
    const moveFocus = sidebar.contains(document.activeElement);
    setOpen(false);
    if (moveFocus && mobile.matches) trigger.focus({ preventScroll: true });
  });
  trigger.addEventListener('click', () => {
    setOpen(true);
    closeButton?.focus();
  });
  backdrop.addEventListener('click', closeDrawer);
  sidebar.addEventListener('click', event => {
    if (trigger.getAttribute('aria-expanded') !== 'true') return;
    if (event.target.closest('[data-drawer-close], a[href]:not([data-nav-toggle])')) closeDrawer();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && trigger.getAttribute('aria-expanded') === 'true') closeDrawer();
  });
}

export function initShellBehaviors() {
  initThemeToggle();
  initHeroDate();
  initNavGroups();
  initDropdowns();
  initAccordions();
  initTabGroups();
  initMobileDrawer();
}
