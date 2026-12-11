import '../../styles/2026/_member-directory.scss';
import {
  cancelInvitation, changeMemberRole, inviteMember, INVITE_ROLES, readWorkspace,
  setMemberStatus, subscribeWorkspace,
} from './workspace-store.js';
import { canMessageMember, chatHref, memberThreadId } from './chat-members.js';

const roles = ['owner', ...INVITE_ROLES];
const statuses = ['active', 'pending', 'suspended'];
const roleHints = {
  owner: 'Owns the workspace and manages its settings.',
  admin: 'Manages workspace settings and members.',
  editor: 'Creates and edits workspace content.',
  viewer: 'Can view workspace content.',
};
const columns = [
  ['name', 'Member'], ['role', 'Role'], ['department', 'Department'],
  ['status', 'Status'], ['lastActive', 'Last active'],
];
const symbols = {
  invite: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6m-3-3h6"/>',
  export: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  previous: '<path d="m14 6-6 6 6 6"/>',
  next: '<path d="m10 6 6 6-6 6"/>',
};
const dateFormat = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
const activityDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const characterEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
let directoryId = 0;

function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${symbols[name]}</svg>`;
}

function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => characterEntities[character]);
}

function label(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function options(values, selected) {
  return values.map(value => `<option value="${value}"${value === selected ? ' selected' : ''}>${label(value)}</option>`).join('');
}

function avatar(member) {
  const initials = member.name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('');
  const tone = Array.from(member.id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4;
  return `<span class="md-avatar md-avatar--${tone}" aria-hidden="true">${escape(initials)}</span>`;
}

function statusBadge(member) {
  return `<span class="md-status md-status--${escape(member.status)}">${escape(label(member.status))}</span>`;
}

function memberRow(member, selected) {
  const id = escape(member.id);
  return `<tr class="${selected ? 'is-selected' : ''}">
    <td class="md-select-cell"><input type="checkbox" data-select="${id}" aria-label="Select ${escape(member.name)}"${selected ? ' checked' : ''}></td>
    <td class="md-person-cell"><button type="button" class="md-person" data-member="${id}" aria-label="View profile for ${escape(member.name)}">
      ${avatar(member)}<span class="md-identity"><strong>${escape(member.name)}</strong><small>${escape(member.email)}</small></span>
    </button></td>
    <td class="md-role-col">${escape(label(member.role))}</td>
    <td class="md-department-col">${escape(member.department || '—')}</td>
    <td>${statusBadge(member)}</td>
    <td class="md-date-col">${member.lastActive ? escape(dateFormat.format(new Date(member.lastActive))) : '—'}</td>
  </tr>`;
}

function exportMembers(members) {
  const fields = ['id', 'name', 'email', 'role', 'department', 'status', 'lastActive'];
  const header = ['ID', 'Name', 'Email', 'Role', 'Department', 'Status', 'Last active'];
  function cell(value) {
    const text = String(value ?? '');
    const safeText = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text) ? `'${text}` : text;
    return `"${safeText.replaceAll('"', '""')}"`;
  }
  const lines = [header, ...members.map(member => fields.map(field => member[field]))];
  const csv = lines.map(row => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'workspace-members.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function mountMemberDirectory(host) {
  const titleId = `member-directory-title-${++directoryId}`;
  let workspace = readWorkspace();
  let activeId = null;
  let returnTarget = null;
  let sortKey = 'name';
  let direction = 1;
  let page = 1;
  let matches = [];
  let visible = [];
  const selected = new Set();

  host.innerHTML = `<section class="md-card card" aria-label="Member directory">
    <header class="md-header"><div><h2 class="md-title">Member directory</h2><p class="md-sub" data-count></p></div>
      <div class="md-actions">
        <button type="button" class="btn btn--ghost" data-export>${icon('export')}<span>Export CSV</span></button>
        <button type="button" class="btn btn--primary" data-invite>${icon('invite')}Invite member</button>
      </div>
    </header>
    <div class="md-toolbar">
      <label class="md-search">${icon('search')}<input class="input" type="search" aria-label="Search members" placeholder="Search name, email or ID"></label>
      <select class="select" aria-label="Filter by role" data-role><option value="">All roles</option>${options(roles)}</select>
      <select class="select" aria-label="Filter by status" data-status><option value="">All statuses</option>${options(statuses)}</select>
    </div>
    <div class="md-table-wrap"><table class="md-table" aria-label="Workspace members"><thead><tr>
      <th class="md-select-cell" scope="col"><input type="checkbox" data-all aria-label="Select all members on this page"></th>
      ${columns.map(([key, title]) => `<th scope="col" class="md-${key === 'lastActive' ? 'date' : key}-col"><button type="button" data-sort="${key}">${title}<span aria-hidden="true"></span></button></th>`).join('')}
    </tr></thead><tbody></tbody></table>
    <div class="md-empty" data-empty hidden><strong>No matching members</strong><button type="button" class="btn btn--ghost" data-reset>Clear filters</button></div></div>
    <div class="md-footer">
      <div><span class="md-range" aria-live="polite" data-range></span><button type="button" class="card-action" data-clear hidden>Clear selection</button></div>
      <div class="md-pager"><select class="select" data-limit aria-label="Members per page"><option value="10">10 per page</option><option value="25">25 per page</option><option value="50">50 per page</option></select>
        <button type="button" class="btn btn--ghost" data-prev aria-label="Previous page">${icon('previous')}</button>
        <button type="button" class="btn btn--ghost" data-next aria-label="Next page">${icon('next')}</button></div>
    </div>
    <div class="md-message" role="status" data-notice></div>
    <dialog class="md-dialog" aria-labelledby="${titleId}"></dialog>
  </section>`;
  const find = selector => host.querySelector(selector);
  const search = find('[type=search]');
  const roleFilter = find('[data-role]');
  const statusFilter = find('[data-status]');
  const limit = find('[data-limit]');
  const exportButton = find('[data-export]');
  const dialog = find('dialog');
  const all = find('[data-all]');
  const body = find('tbody');
  const notice = message => { find('[data-notice]').textContent = message; };

  function updateSelection() {
    const pageCount = visible.filter(member => selected.has(member.id)).length;
    all.checked = visible.length > 0 && pageCount === visible.length;
    all.indeterminate = pageCount > 0 && pageCount < visible.length;
    all.disabled = visible.length === 0;
    for (const box of body.querySelectorAll('[data-select]')) {
      box.checked = selected.has(box.dataset.select);
      box.closest('tr').classList.toggle('is-selected', box.checked);
    }
    const selectedCount = selected.size;
    find('[data-clear]').hidden = selectedCount === 0;
    exportButton.querySelector('span').textContent = selectedCount ? `Export selected (${selectedCount})` : 'Export CSV';
    exportButton.disabled = !selectedCount && !matches.length;
  }

  function drawTable() {
    const query = search.value.trim().toLowerCase();
    matches = workspace.members.filter(member =>
      (!roleFilter.value || roleFilter.value === member.role) &&
      (!statusFilter.value || statusFilter.value === member.status) &&
      (!query || [member.name, member.email, member.id].some(value => value.toLowerCase().includes(query)))
    ).sort((a, b) => direction * (String(a[sortKey] ?? '').localeCompare(String(b[sortKey] ?? '')) || a.id.localeCompare(b.id)));
    const size = Number(limit.value);
    const pages = Math.ceil(matches.length / size);
    page = Math.max(1, Math.min(page, pages));
    const offset = (page - 1) * size;
    visible = matches.slice(offset, offset + size);
    body.innerHTML = visible.map(member => memberRow(member, selected.has(member.id))).join('');
    for (const button of host.querySelectorAll('[data-sort]')) {
      const current = button.dataset.sort === sortKey;
      button.parentElement.setAttribute('aria-sort', current ? (direction === 1 ? 'ascending' : 'descending') : 'none');
      button.querySelector('span').textContent = current ? (direction === 1 ? '↑' : '↓') : '';
    }
    const count = workspace.members.filter(member => member.status === 'pending').length;
    find('[data-count]').textContent = `${workspace.members.length} members · ${count} pending ${count === 1 ? 'invitation' : 'invitations'}`;
    find('[data-range]').textContent = matches.length ? `${offset + 1}–${offset + visible.length} of ${matches.length}` : '0 members';
    find('[data-empty]').hidden = matches.length !== 0;
    find('[data-prev]').disabled = page === 1;
    find('[data-next]').disabled = page >= pages;
    updateSelection();
  }

  function resetFilters() {
    search.value = '';
    roleFilter.value = '';
    statusFilter.value = '';
    page = 1;
    drawTable();
  }

  function roleField(role) {
    return `<label class="field"><span class="field-label">Workspace role</span>
      <select class="select" aria-label="Workspace role" aria-describedby="${titleId}-hint" name="role">${options(INVITE_ROLES, role)}</select>
      <span class="field-help" id="${titleId}-hint" data-role-hint>${roleHints[role]}</span></label>`;
  }

  function sheet(title, content) {
    dialog.innerHTML = `<div class="md-sheet"><header class="md-sheet-head"><h2 class="md-title" id="${titleId}" tabindex="-1">${escape(title)}</h2>
      <button type="button" class="btn btn--ghost md-close" data-close aria-label="Close dialog">${icon('close')}</button></header>
      ${content}<p class="md-error" role="alert"></p><p class="md-feedback" role="status"></p></div>`;
  }

  function show(trigger) {
    if (!dialog.hasAttribute('open')) {
      returnTarget = trigger || document.activeElement;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else {
        // Older browsers present the form in the page flow with normal tab navigation.
        dialog.dataset.inline = '';
        dialog.setAttribute('role', 'region');
        dialog.setAttribute('open', '');
      }
    }
  }

  function close(manual = false) {
    if (!dialog.hasAttribute('open')) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
    activeId = null;
    if (manual) {
      const replacement = [...body.querySelectorAll('[data-member]')].find(button => button.dataset.member === returnTarget?.dataset?.member);
      const target = returnTarget?.isConnected && returnTarget !== document.body ? returnTarget : replacement || find('[data-invite]');
      target.focus();
      host.dispatchEvent(new CustomEvent('member-directory-close', { bubbles: true }));
    }
    returnTarget = null;
  }

  function openInvite(trigger) {
    activeId = null;
    sheet('Invite member', `<p class="md-intro">Create a pending invitation in this browser’s demo workspace.</p>
      <form data-invite-form class="md-form">
        <label class="field"><span class="field-label">Full name</span><input class="input" name="name" autocomplete="name" maxlength="80" required></label>
        <label class="field"><span class="field-label">Email address</span><input class="input" type="email" name="email" autocomplete="email" maxlength="254" required></label>
        ${roleField(workspace.settings.defaultRole)}
        <div class="md-form-actions"><button type="button" class="btn btn--ghost" data-close>Cancel</button><button type="submit" class="btn btn--primary">Create invitation</button></div>
      </form>`);
    show(trigger);
    dialog.querySelector('[name=name]').focus();
  }

  function drawProfile(member) {
    const history = workspace.activity.filter(event => event.memberId === member.id);
    const actions = { active: 'Suspend member', suspended: 'Reactivate member', pending: 'Cancel invitation' };
    const recent = member.lastActive ? dateFormat.format(new Date(member.lastActive)) : 'No activity yet';
    sheet('Member profile', `<div class="md-profile">
      ${avatar(member)}<div class="md-identity"><strong>${escape(member.name)}</strong><small>${escape(member.email)}</small></div>
      ${statusBadge(member)}</div>
      ${canMessageMember(member) ? `<div class="md-actions"><a class="btn btn--ghost" href="${chatHref(memberThreadId(member.id))}" aria-label="Message ${escape(member.name)}">Message</a></div>` : ''}
      <dl class="md-details"><div><dt>Member ID</dt><dd>${escape(member.id)}</dd></div><div><dt>Department</dt><dd>${escape(member.department || 'Unassigned')}</dd></div>
        <div><dt>Current role</dt><dd>${escape(label(member.role))}</dd></div><div><dt>Last active</dt><dd>${escape(recent)}</dd></div></dl>
      ${member.role === 'owner' ? '<p class="md-intro">Workspace owners have permanent access.</p>' : `<form class="md-role-form" data-role-form>${roleField(member.role)}
        <button type="submit" class="btn btn--ghost" disabled>Save role</button></form>
        <div class="md-access"><button type="button" class="btn btn--ghost" data-status-action>${actions[member.status]}</button>
          <div data-confirm-box hidden><p>${member.status === 'pending' ? 'Remove this pending invitation from the workspace?' : 'Suspend this member’s workspace access?'}</p>
          <div class="md-actions"><button type="button" class="btn btn--ghost" data-keep>Keep ${member.status === 'pending' ? 'invitation' : 'active'}</button>
          <button type="button" class="btn btn--ghost" data-confirm>${actions[member.status]}</button></div></div></div>`}
      <section class="md-history" aria-label="Member activity"><h3>Member activity</h3>
        ${history.length ? `<ol>${history.map(event => `<li><span>${escape(event.message)}</span><time datetime="${escape(event.at)}">${escape(activityDate.format(new Date(event.at)))}</time></li>`).join('')}</ol>` : '<p>No recorded changes.</p>'}</section>`);
  }

  function openMember(id, trigger) {
    const member = workspace.members.find(item => item.id === id);
    if (!member) return;
    activeId = id;
    drawProfile(member);
    show(trigger);
    dialog.querySelector('h2').focus();
  }

  function perform(action, message, dismiss = false) {
    try {
      action();
      if (dismiss) close(true);
      notice(message);
      if (dialog.hasAttribute('open')) {
        dialog.querySelector('.md-feedback').textContent = message;
        dialog.querySelector('h2').focus();
      }
    } catch (error) {
      dialog.querySelector('.md-error').textContent = error.message;
    }
  }

  function changeStatus(member) {
    if (member.status === 'pending') {
      perform(() => cancelInvitation(member.id), `Invitation for ${member.name} canceled.`, true);
    } else {
      const status = member.status === 'active' ? 'suspended' : 'active';
      perform(() => setMemberStatus(member.id, status), `${member.name} is now ${status}.`);
    }
  }

  function onClick(event) {
    const button = event.target.closest('button');
    if (!button || !host.contains(button)) return;
    const data = button.dataset;
    if ('close' in data) close(true);
    else if ('invite' in data) openInvite(button);
    else if ('member' in data) openMember(data.member, button);
    else if ('sort' in data) {
      direction = sortKey === data.sort ? direction * -1 : 1;
      sortKey = data.sort;
      page = 1;
      drawTable();
    } else if ('prev' in data || 'next' in data) {
      page += 'next' in data ? 1 : -1;
      drawTable();
      if (button.disabled) find('next' in data ? '[data-prev]' : '[data-next]').focus();
    } else if ('clear' in data) {
      selected.clear();
      updateSelection();
      search.focus();
    } else if ('reset' in data) {
      resetFilters();
      search.focus();
    } else if ('export' in data) {
      const members = selected.size ? workspace.members.filter(member => selected.has(member.id)) : matches;
      exportMembers(members);
      notice(`Exported ${members.length} ${members.length === 1 ? 'member' : 'members'}.`);
    } else if ('keep' in data) {
      find('[data-confirm-box]').hidden = true;
      find('[data-status-action]').hidden = false;
      find('[data-status-action]').focus();
    } else if ('statusAction' in data || 'confirm' in data) {
      const member = workspace.members.find(item => item.id === activeId);
      if (!member) return;
      if ('confirm' in data || member.status === 'suspended') changeStatus(member);
      else {
        find('[data-confirm-box]').hidden = false;
        button.hidden = true;
        find('[data-keep]').focus();
      }
    }
  }

  function onChange(event) {
    const target = event.target;
    if (target === all) {
      for (const member of visible) {
        if (all.checked) selected.add(member.id);
        else selected.delete(member.id);
      }
      updateSelection();
    } else if (target.matches('[data-select]')) {
      if (target.checked) selected.add(target.dataset.select);
      else selected.delete(target.dataset.select);
      updateSelection();
    } else if (target.matches('[data-role], [data-status], [data-limit]')) {
      page = 1;
      drawTable();
    } else if (target.matches('[name=role]')) {
      find('[data-role-hint]').textContent = roleHints[target.value];
      const submit = find('[data-role-form] [type=submit]');
      if (submit) submit.disabled = target.value === workspace.members.find(item => item.id === activeId)?.role;
    }
  }

  function onSearch() {
    page = 1;
    drawTable();
  }

  function onSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const data = Object.fromEntries(new FormData(form));
    if (form.matches('[data-invite-form]')) {
      perform(() => inviteMember(data), `Invitation created for ${data.email}.`, true);
    } else if (form.matches('[data-role-form]')) {
      perform(() => changeMemberRole(activeId, data.role), `Role changed to ${label(data.role)}.`);
    }
  }

  function onEscape(event) {
    if (event.key === 'Escape' && dialog.hasAttribute('open')) {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  }

  function onCancel(event) {
    event.preventDefault();
    close(true);
  }

  const unsubscribe = subscribeWorkspace(next => {
    const previous = workspace.members.find(item => item.id === activeId);
    workspace = next;
    for (const id of selected) {
      if (!next.members.some(item => item.id === id)) selected.delete(id);
    }
    const focused = document.activeElement;
    drawTable();
    if (focused && !focused.isConnected) {
      const replacement = [...body.querySelectorAll('[data-member], [data-select]')].find(element =>
        (focused.dataset.member && element.dataset.member === focused.dataset.member) ||
        (focused.dataset.select && element.dataset.select === focused.dataset.select)
      );
      (replacement || search).focus();
    }
    if (activeId) {
      const member = next.members.find(item => item.id === activeId);
      if (!member) close(true);
      else if (JSON.stringify(member) !== JSON.stringify(previous)) {
        drawProfile(member);
        dialog.querySelector('h2').focus();
      }
    }
  });
  host.addEventListener('click', onClick);
  host.addEventListener('change', onChange);
  host.addEventListener('submit', onSubmit);
  dialog.addEventListener('keydown', onEscape);
  dialog.addEventListener('cancel', onCancel);
  search.addEventListener('input', onSearch);
  drawTable();
  return {
    openInvite, openMember, close: () => close(),
    destroy() {
      close();
      unsubscribe();
      host.removeEventListener('click', onClick);
      host.removeEventListener('change', onChange);
      host.removeEventListener('submit', onSubmit);
      host.replaceChildren();
    },
  };
}
