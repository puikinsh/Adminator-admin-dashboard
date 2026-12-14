import { t } from './i18n.js';
import '../../styles/2026/_ui-elements.scss';

function initTabs(page, options) {
  for (const list of page.querySelectorAll('[role="tablist"]')) {
    const tabs = [...list.querySelectorAll('[role="tab"]')];

    function select(selected) {
      for (const tab of tabs) {
        const active = tab === selected;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
      }
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(tab), options);
      tab.addEventListener('keydown', event => {
        let next;
        const forward = document.documentElement.dir === 'rtl' ? -1 : 1;
        switch (event.key) {
        case 'ArrowLeft': next = tabs[(index - forward + tabs.length) % tabs.length]; break;
        case 'ArrowRight': next = tabs[(index + forward + tabs.length) % tabs.length]; break;
        case 'Home': next = tabs[0]; break;
        case 'End': next = tabs[tabs.length - 1]; break;
        default: return;
        }
        event.preventDefault();
        select(next);
        next.focus();
      }, options);
    });
  }
}

function initProjectDialog(page, options) {
  const project = page.querySelector('[data-sample-project]');
  const open = page.querySelector('[data-open-project-dialog]');
  const undo = page.querySelector('[data-undo-project]');
  const status = page.querySelector('[data-project-status]');
  const dialog = page.querySelector('.ui-project-dialog');
  open.addEventListener('click', () => {
    dialog.returnValue = '';
    dialog.showModal();
  }, options);
  dialog.querySelector('[data-cancel-project]').addEventListener('click', () => dialog.close(), options);
  dialog.querySelector('[data-confirm-project]').addEventListener('click', () => dialog.close('delete'), options);
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'delete') {
      project.hidden = true;
      open.hidden = true;
      undo.hidden = false;
      status.textContent = t('Northwind dashboard deleted.');
      undo.focus();
    } else {
      open.focus();
    }
  }, options);
  undo.addEventListener('click', () => {
    project.hidden = false;
    open.hidden = false;
    undo.hidden = true;
    status.textContent = t('Northwind dashboard restored.');
    open.focus();
  }, options);
}

function initAlerts(page, options) {
  const buttons = [...page.querySelectorAll('[data-dismiss-alert]')];
  const restore = page.querySelector('[data-restore-alerts]');
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      button.closest('.alert').hidden = true;
      restore.hidden = false;
      const next = buttons.slice(index + 1).find(item => !item.closest('.alert').hidden);
      (next || restore).focus();
    }, options);
  });
  restore.addEventListener('click', () => {
    const first = buttons.find(button => button.closest('.alert').hidden);
    buttons.forEach(button => { button.closest('.alert').hidden = false; });
    restore.hidden = true;
    first?.focus();
  }, options);
}

function initHints(page, options) {
  let visible;
  let pinned = false;

  function hide() {
    if (visible) visible.hidden = true;
    visible = null;
    pinned = false;
  }

  for (const hint of page.querySelectorAll('.popover-demo')) {
    const trigger = hint.querySelector('button');
    const tip = hint.querySelector('[role="tooltip"]');
    function show() {
      if (visible === tip) return;
      hide();
      visible = tip;
      tip.hidden = false;
    }

    hint.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') show();
    }, options);
    hint.addEventListener('pointerleave', () => {
      if (visible === tip && !pinned && document.activeElement !== trigger) hide();
    }, options);
    trigger.addEventListener('focus', show, options);
    trigger.addEventListener('blur', () => {
      if (visible === tip) hide();
    }, options);
    trigger.addEventListener('click', () => {
      if (visible === tip && pinned) {
        hide();
      } else {
        show();
        pinned = true;
      }
    }, options);
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') hide();
  }, options);
  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('.popover-demo')) hide();
  }, options);
}

export function initUiElements() {
  const page = document.querySelector('[data-ui-elements]');
  if (!page || page.dataset.ready) return;
  const controller = new AbortController();
  const options = { signal: controller.signal };
  initTabs(page, options);
  initProjectDialog(page, options);
  initAlerts(page, options);
  initHints(page, options);
  page.dataset.ready = 'true';
  return () => {
    controller.abort();
    delete page.dataset.ready;
  };
}
