import { t } from './i18n.js';
import { getLocale } from './locale-format.mjs';
import { readWorkspace, subscribeWorkspace } from './workspace-store.js';

const dateFormat = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });

export function initWorkspaceNotifications(list) {
  function render({ activity }) {
    const rows = activity.slice(0, 3).map(event => {
      const row = document.createElement('a');
      row.className = 'dd-item';
      row.href = 'workspace.html#activity';

      const avatar = document.createElement('span');
      avatar.className = 'dd-avatar a1';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = event.actor.split(/\s+/).slice(0, 2).map(word => word[0]).join('');
      const body = document.createElement('div');
      body.className = 'dd-body';
      const text = document.createElement('div');
      text.className = 'dd-text';
      text.textContent = event.message;
      const time = document.createElement('time');
      time.className = 'dd-time';
      time.dateTime = event.at;
      time.textContent = dateFormat.format(new Date(event.at));
      body.append(text, time);
      row.append(avatar, body);
      return row;
    });
    list.replaceChildren(...rows);
    if (!rows.length) list.textContent = t('No workspace activity yet.');
  }

  render(readWorkspace());
  return subscribeWorkspace(render);
}
