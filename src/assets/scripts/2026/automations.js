import { t } from './i18n.js';
import { getLocale, formatPercent } from './locale-format.mjs';
import '../../styles/2026/_automations.scss';
import {
  acknowledgeFlag, AUTOMATIONS_KEY, metrics, readAutomations, runRules, saveRule, setRuleEnabled,
} from './automation-store.js';
import { getBudgetSnapshot } from './usage-model.js';

const number = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeZone: 'UTC' });
const timestamp = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function amount(metric, value) {
  return metric === 'budget' ? formatPercent(value / 100, { maximumFractionDigits: 2 }) : number.format(value);
}

function condition(rule) {
  return `${t(metrics[rule.metric])} ≥ ${amount(rule.metric, rule.threshold)}`;
}

function measured(check) {
  const text = amount(check.metric, check.value);
  if (check.triggered === false && text === amount(check.metric, check.threshold)) return `<${text}`;
  return text;
}

function dateTime(iso) {
  const node = element('time', 'au-time', timestamp.format(new Date(iso)));
  node.dateTime = iso;
  return node;
}

function control(label, action, id) {
  const button = element('button', 'au-control', t(label));
  button.type = 'button';
  button.dataset.action = action;
  button.dataset.id = id;
  return button;
}

function ruleRow(rule) {
  const item = element('li', 'au-rule');
  item.dataset.ruleId = rule.id;
  const title = element('div', 'au-rule-title');
  const status = element('span', `au-status${rule.enabled ? ' is-enabled' : ''}`, t(rule.enabled ? 'Enabled' : 'Paused'));
  title.append(element('h3', '', rule.name), status);
  const controls = element('div', 'au-controls');
  controls.append(control('Edit', 'edit', rule.id), control(rule.enabled ? 'Pause' : 'Enable', 'toggle', rule.id));
  item.append(title, element('p', 'au-condition', condition(rule)), controls);
  return item;
}

function flagRow(flag) {
  const row = element('div', 'au-flag');
  row.append(element('h3', '', flag.name), element('p', 'au-condition', condition(flag)),
    element('p', 'au-flag-value', `Measured ${measured(flag)}`), dateTime(flag.at),
    control('Acknowledge', 'acknowledge', flag.id));
  return row;
}

function runRow(run, runNumber, expanded, flags) {
  const details = element('details', 'au-run');
  details.dataset.run = String(runNumber);
  details.open = expanded.has(String(runNumber));
  const summary = element('summary', 'au-run-summary');
  const status = run.checks.filter(check => check.triggered).length;
  summary.append(element('strong', '', `Run ${runNumber}`), dateTime(run.at),
    element('span', `au-outcome${status ? ' has-flags' : ''}`, `${status} triggered`));
  const list = element('ul', 'au-checks');
  for (const check of run.checks) {
    const row = element('li', 'au-check');
    const info = element('div', '');
    info.append(element('strong', '', check.name), element('small', '', condition(check)));
    row.append(info, element('span', 'au-check-reading', `Measured ${measured(check)}`),
      element('span', 'au-check-state', check.triggered ? 'Triggered' : 'Below threshold'));
    const flag = flags.get(check.flagId);
    if (flag?.acknowledgedAt) {
      const note = element('small', 'au-reviewed', 'Flag acknowledged ');
      note.append(dateTime(flag.acknowledgedAt));
      info.append(note);
    }
    list.append(row);
  }
  details.append(summary, element('p', 'au-asof', `Sample through ${day.format(new Date(run.asOf))}`), list);
  return details;
}

export function initAutomations() {
  const host = document.querySelector('[data-automations-page]');
  if (!host) return;
  const find = selector => host.querySelector(selector);
  const form = find('[data-rule-form]');
  const fields = form.elements;
  const ruleList = find('[data-rule-list]');
  const queue = find('[data-review-queue]');
  const history = find('[data-run-history]');
  const runButton = find('[data-run-rules]');
  const newButton = find('[data-new-rule]');
  const feedback = find('[data-automation-status]');
  let editing;
  let previousRunCount = -1;
  let busy = false;

  function render() {
    const usage = getBudgetSnapshot();
    find('[data-snapshot-date]').textContent = t('Sample through {date}', { date: day.format(new Date(usage.asOf)) });
    find('[data-budget-reading]').textContent = amount('budget', usage.percentUsed);
    find('[data-requests-reading]').textContent = amount('requests', usage.requests);
    const state = readAutomations();
    runButton.disabled = !state.rules.some(rule => rule.enabled);
    ruleList.replaceChildren(...state.rules.map(ruleRow));
    const pending = state.flags.filter(flag => !flag.acknowledgedAt);
    find('[data-queue-count]').textContent = String(pending.length);
    queue.replaceChildren(...pending.map(flagRow));
    if (!pending.length) {
      const empty = element('div', 'au-empty');
      empty.append(element('strong', '', t(state.flags.length ? 'All flags acknowledged' : 'No open flags')),
        element('p', '', t(state.flags.length ? 'Reviewed results remain in run history.' : 'Matching rules will appear here after a run.')));
      queue.append(empty);
    }
    const expanded = new Set([...history.querySelectorAll('details[open]')].map(detail => detail.dataset.run));
    if (previousRunCount !== state.runs.length) expanded.add(String(state.runs.length));
    previousRunCount = state.runs.length;
    find('[data-run-count]').textContent = t(state.runs.length === 1 ? '1 run' : '{count} runs', { count: number.format(state.runs.length) });
    const flags = new Map(state.flags.map(flag => [flag.id, flag]));
    history.replaceChildren(...state.runs.map((run, index) => runRow(run, state.runs.length - index, expanded, flags)));
    if (!state.runs.length) {
      const empty = element('div', 'au-empty');
      empty.append(element('strong', '', t('No runs yet')), element('p', '', t('Run your enabled rules to see their measured values and results.')));
      history.append(empty);
    }
  }

  function openEditor(rule) {
    editing = rule?.id;
    find('[data-editor-title]').textContent = t(rule ? 'Edit rule' : 'New rule');
    fields.ruleName.value = rule?.name ?? '';
    fields.metric.value = rule?.metric ?? 'budget';
    fields.threshold.value = rule?.threshold ?? 80;
    find('[data-rule-error]').textContent = '';
    form.hidden = false;
    fields.ruleName.focus();
  }

  function focusRule(action, id) {
    const match = [...ruleList.querySelectorAll('button')].find(button =>
      button.dataset.id === id && button.dataset.action === action);
    (match || newButton).focus();
  }

  function closeEditor() {
    form.hidden = true;
    focusRule('edit', editing);
    editing = undefined;
  }

  async function act(update, success, after, errorTarget = feedback) {
    if (busy) return;
    busy = true;
    errorTarget.textContent = '';
    try {
      await update();
      render();
      feedback.textContent = success;
      after?.();
    } catch (error) {
      errorTarget.textContent = error.message;
    } finally {
      busy = false;
    }
  }

  function onClick(event) {
    const button = event.target.closest('button');
    if (!button || busy) return;
    if (button === newButton) return openEditor();
    if (button.hasAttribute('data-cancel-rule')) return closeEditor();
    if (button === runButton) return act(runRules, 'Run complete. Results are in run history.');
    const { action, id } = button.dataset;
    if (action === 'acknowledge') {
      return act(() => acknowledgeFlag(id), 'Flag acknowledged.', () => {
        (queue.querySelector('button') || find('#au-queue-title')).focus();
      });
    }
    if (action === 'edit' || action === 'toggle') {
      const rule = readAutomations().rules.find(item => item.id === id);
      if (!rule) return render();
      if (action === 'edit') return openEditor(rule);
      return act(() => setRuleEnabled(id, !rule.enabled), rule.enabled ? 'Rule paused.' : 'Rule enabled.',
        () => focusRule('toggle', id));
    }
  }

  function onSubmit(event) {
    event.preventDefault();
    const rule = { id: editing, name: fields.ruleName.value, metric: fields.metric.value,
      threshold: fields.threshold.valueAsNumber };
    return act(() => saveRule(rule), 'Rule saved.', closeEditor, find('[data-rule-error]'));
  }

  function onStorage(event) {
    if (event.key !== null && event.key !== AUTOMATIONS_KEY) {
      find('[data-budget-reading]').textContent = amount('budget', getBudgetSnapshot().percentUsed);
      return;
    }
    const focused = document.activeElement;
    const run = focused.closest('details')?.dataset.run;
    render();
    if (focused.isConnected) return;
    if (run) {
      const summary = [...history.querySelectorAll('summary')].find(item => item.parentElement.dataset.run === run);
      (summary || runButton).focus();
    } else if (focused.dataset.action === 'acknowledge') {
      const button = [...queue.querySelectorAll('button')].find(item => item.dataset.id === focused.dataset.id);
      (button || find('#au-queue-title')).focus();
    } else {
      focusRule(focused.dataset.action, focused.dataset.id);
    }
  }

  function onEditorKey(event) {
    if (event.key === 'Escape' && !form.hidden) {
      event.preventDefault();
      closeEditor();
    }
  }

  render();
  host.dataset.ready = 'true';
  host.addEventListener('click', onClick);
  form.addEventListener('submit', onSubmit);
  form.addEventListener('keydown', onEditorKey);
  window.addEventListener('storage', onStorage);
  return () => {
    host.removeEventListener('click', onClick);
    form.removeEventListener('submit', onSubmit);
    form.removeEventListener('keydown', onEditorKey);
    window.removeEventListener('storage', onStorage);
    delete host.dataset.ready;
  };
}
