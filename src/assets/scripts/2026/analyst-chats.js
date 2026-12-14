import { localize, t } from './i18n.js';
import { getLocale, formatNumber } from './locale-format.mjs';
import { CHANNELS, getReport } from './sales-data.mjs';
import { newConversation } from './analyst-store.js';

const dateFormatter = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function labelDate(isoDate) {
  return dateFormatter.format(new Date(`${isoDate}T00:00:00Z`));
}

export function periodLabel(start, end) {
  return start === end ? labelDate(start) : `${labelDate(start)} – ${labelDate(end)}`;
}

export function reportTitle(filters) {
  const channel = CHANNELS.find(item => item.key === filters.channel);
  const title = channel ? t('{channel} sales', { channel: t(channel.label) }) : t('Weekly sales');
  if (filters.day) return `${t(channel?.label || 'Sales')} · ${labelDate(filters.day)}`;
  return filters.period === 'prior' ? `${title} · ${t('Prior week')}` : title;
}

export function renderChats(list, chats, active) {
  const entries = chats.map(chat => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'analyst-chat';
    row.dataset.chatId = chat.id;
    row.title = chat.name;
    row.innerHTML = `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2Z"/><path d="M8 9h8m-8 4h5"/></svg>
      <span><strong></strong><small></small></span><em>Draft</em>`;
    if (chat === active) row.setAttribute('aria-current', 'true');
    const { start, end } = getReport(chat.filters);
    const date = chat.filters.day ? labelDate(chat.filters.day) : periodLabel(start, end);
    const count = chat.turns.length;
    row.querySelector('strong').textContent = chat.name;
    const label = count ? t(count === 1 ? '{count} question' : '{count} questions', { count: formatNumber(count) }) : t('Briefing');
    row.querySelector('small').textContent = `${date} · ${label}`;
    row.querySelector('em').textContent = t('Draft');
    row.querySelector('em').hidden = !chat.draft;
    return row;
  });
  list.replaceChildren(...entries);
}

// The report for a conversation is fixed. Changing it starts a separate history.
export function chatDialog(active, create, { names, start, rename, remove }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'analyst-settings card';
  dialog.setAttribute('aria-labelledby', 'chat-settings-title');
  dialog.innerHTML = `
    <form>
      <h2 class="card-title" id="chat-settings-title">${create ? 'New chat' : 'Edit chat'}</h2>
      <label class="field"><span class="field-label">Chat name</span>
        <input class="input" type="text" name="title" maxlength="64" autocomplete="off" autofocus>
      </label>
      ${create ? `<label class="field"><span class="field-label">Report week</span><select class="select" name="period"></select></label>
        <label class="field"><span class="field-label">Channel</span><select class="select" name="channel"></select></label>
        <label class="field"><span class="field-label">Day</span><select class="select" name="day"></select></label>` : ''}
      <p class="field-help">Chats and drafts are saved in this browser.</p>
      <footer>
        ${create ? '' : '<button type="button" class="btn btn--ghost" data-remove>Delete chat</button>'}
        <button type="button" class="btn btn--ghost" data-cancel>Cancel</button>
        <button class="btn btn--primary">${create ? 'Start chat' : 'Save changes'}</button>
      </footer>
    </form>
    <div hidden>
      <h2 class="card-title">Delete this chat?</h2>
      <p></p>
      <footer><button type="button" class="btn btn--ghost" data-keep>Keep chat</button>
        <button type="button" class="btn btn--primary" data-confirm>Delete chat</button></footer>
    </div>`;
  localize(dialog);
  const form = dialog.querySelector('form');
  const input = form.elements.namedItem('title');
  const filters = () => Object.fromEntries(new FormData(form));
  if (create) {
    const { period, channel, day } = form.elements;
    for (const key of ['week', 'prior']) {
      const report = getReport({ period: key });
      period.add(new Option(`${periodLabel(report.start, report.end)}, ${formatNumber(report.end.slice(0, 4), { useGrouping: false })}`, key));
    }
    channel.add(new Option(t('All channels'), 'all'));
    for (const item of CHANNELS) channel.add(new Option(t(item.label), item.key));
    period.value = active.filters.period;
    channel.value = active.filters.channel;
    function populateDays() {
      day.replaceChildren(new Option(t('All days'), ''));
      for (const { date } of getReport({ period: period.value }).days) day.add(new Option(labelDate(date), date));
    }
    populateDays();
    day.value = active.filters.day;
    period.addEventListener('change', populateDays);
    const suggest = () => {
      const base = reportTitle(filters());
      const used = names();
      let name = base;
      let index = 2;
      while (used.includes(name.toLowerCase())) name = `${base} (${index++})`;
      input.placeholder = name;
    };
    form.addEventListener('change', suggest);
    suggest();
  } else {
    input.value = active.name;
    input.required = true;
    input.pattern = '.*\\S.*';
    const confirm = dialog.querySelector('div');
    confirm.querySelector('p').textContent = t('“{name}” and its draft will be removed from this browser.', { name: active.name });
    const deleteButton = form.querySelector('[data-remove]');
    const keep = confirm.querySelector('[data-keep]');
    deleteButton.addEventListener('click', () => {
      form.hidden = true;
      confirm.hidden = false;
      keep.focus();
    });
    keep.addEventListener('click', () => {
      confirm.hidden = true;
      form.hidden = false;
      deleteButton.focus();
    });
    confirm.querySelector('[data-confirm]').addEventListener('click', () => {
      dialog.close();
      remove();
    });
  }
  form.querySelector('[data-cancel]').addEventListener('click', () => dialog.close());
  input.addEventListener('input', () => input.setCustomValidity(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const name = input.value.trim() || input.placeholder;
    if (!name) return;
    if ((create || name.toLowerCase() !== active.name.toLowerCase()) && names().includes(name.toLowerCase())) {
      input.setCustomValidity(t('A chat with that name already exists.'));
      input.reportValidity();
      return;
    }
    dialog.close();
    if (create) start(newConversation(name, filters()));
    else rename(name);
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
