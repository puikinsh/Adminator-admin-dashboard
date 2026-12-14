import { t } from './i18n.js';
import { getLocale, formatNumber } from './locale-format.mjs';
import '../../styles/2026/_workspace.scss';
import { BILLING_KEY, getPlanSnapshot } from './billing-store.js';
import { mountMemberDirectory } from './member-directory.js';
import { OWNER_ID, readWorkspace, saveWorkspaceSettings, subscribeWorkspace } from './workspace-store.js';

const dayFormat = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'full' });
const timeFormat = new Intl.DateTimeFormat(getLocale(), { hour: 'numeric', minute: '2-digit' });

function renderActivity(timeline, empty, activity) {
  const fragment = document.createDocumentFragment();
  let dayLabel = '';
  let list;
  for (const event of activity) {
    const at = new Date(event.at);
    const label = dayFormat.format(at);
    if (label !== dayLabel) {
      dayLabel = label;
      const group = document.createElement('section');
      group.className = 'ws-day';
      const heading = document.createElement('h3');
      heading.textContent = label;
      list = document.createElement('ol');
      list.className = 'ws-events';
      group.append(heading, list);
      fragment.append(group);
    }
    const item = document.createElement('li');
    const message = document.createElement('span');
    message.textContent = event.message;
    const time = document.createElement('time');
    time.dateTime = event.at;
    time.textContent = timeFormat.format(at);
    item.append(message, time);
    list.append(item);
  }
  timeline.replaceChildren(fragment);
  empty.hidden = activity.length > 0;
}

export function initWorkspace() {
  const page = document.querySelector('[data-workspace]');
  if (!page) return;

  const nav = page.querySelector('.ws-nav');
  const panels = [...page.querySelectorAll('[data-ws-panel]')];
  const directoryHost = page.querySelector('[data-ws-directory]');
  const directory = mountMemberDirectory(directoryHost);
  const title = page.querySelector('[data-ws-name]');
  const memberCount = page.querySelector('[data-ws-count]');
  const form = page.querySelector('[data-ws-form]');
  const nameInput = form.elements.workspaceName;
  const roleInput = form.elements.defaultRole;
  const feedback = page.querySelector('[data-ws-feedback]');
  const timeline = page.querySelector('[data-ws-timeline]');
  const empty = page.querySelector('[data-ws-empty]');
  let state;
  let section;

  function updatePlan(event) {
    if (event?.key && event.key !== BILLING_KEY) return;
    const { plan, seats } = getPlanSnapshot();
    page.querySelector('[data-ws-plan]').textContent = t('{plan} · {used} of {total} seats · Billing →', {
      plan: plan.name, used: formatNumber(seats), total: formatNumber(plan.seats),
    });
  }

  function refresh(next) {
    updatePlan();
    // Preserve unfinished edits if another tab updates this workspace.
    if (!state || nameInput.value === state.settings.name) nameInput.value = next.settings.name;
    if (!state || roleInput.value === state.settings.defaultRole) roleInput.value = next.settings.defaultRole;
    state = next;
    title.textContent = state.settings.name;
    memberCount.textContent = formatNumber(state.members.length);
    if (section === 'activity') renderActivity(timeline, empty, state.activity);
  }

  function showRoute(event) {
    const route = window.location.hash.slice(1);
    section = ['settings', 'activity'].includes(route) ? route : 'members';
    const currentLink = nav.querySelector(`a[href="#${section}"]`);
    directory.close();
    for (const panel of panels) panel.hidden = panel.dataset.wsPanel !== section;
    for (const link of nav.querySelectorAll('a')) link.removeAttribute('aria-current');
    currentLink.setAttribute('aria-current', 'page');
    document.title = `${t(section[0].toUpperCase() + section.slice(1))} · ${t('Workspace')} · Adminator`;
    if (section === 'activity') renderActivity(timeline, empty, state.activity);
    // A shell menu hides its links after selection. Move focus into the destination.
    if (event) currentLink.focus({ preventScroll: true });
    if (route === 'invite') directory.openInvite(currentLink);
    if (route === 'profile') directory.openMember(OWNER_ID, currentLink);
    if (route.startsWith('member-')) directory.openMember(route.slice('member-'.length), currentLink);
  }

  function onDirectoryClose() {
    const { hash } = window.location;
    if (hash === '#invite' || hash === '#profile' || hash.startsWith('#member-')) {
      window.history.replaceState(window.history.state, '', '#members');
    }
  }

  function clearFeedback() {
    feedback.textContent = '';
    feedback.classList.remove('is-error');
  }

  function onSubmit(event) {
    event.preventDefault();
    clearFeedback();
    try {
      const updated = saveWorkspaceSettings({ name: nameInput.value, defaultRole: roleInput.value });
      nameInput.value = updated.settings.name;
      roleInput.value = updated.settings.defaultRole;
      feedback.textContent = t('Changes saved.');
    } catch (error) {
      feedback.textContent = t(error.message);
      feedback.classList.add('is-error');
    }
  }

  refresh(readWorkspace());
  window.addEventListener('storage', updatePlan);
  window.addEventListener('pageshow', updatePlan);
  showRoute();
  const unsubscribe = subscribeWorkspace(refresh);
  window.addEventListener('hashchange', showRoute);
  directoryHost.addEventListener('member-directory-close', onDirectoryClose);
  form.addEventListener('submit', onSubmit);
  form.addEventListener('input', clearFeedback);

  return () => {
    unsubscribe();
    window.removeEventListener('storage', updatePlan);
    window.removeEventListener('pageshow', updatePlan);
    window.removeEventListener('hashchange', showRoute);
    directoryHost.removeEventListener('member-directory-close', onDirectoryClose);
    form.removeEventListener('submit', onSubmit);
    form.removeEventListener('input', clearFeedback);
    directory.destroy();
  };
}
