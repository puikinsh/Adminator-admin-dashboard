import { formatMoney, getReport, normalizeFilters } from './sales-data.mjs';

export const questions = [
  'How many orders?',
  'Which channel led sales?',
  'What was the average order value?',
];

function changeText(cents) {
  if (!cents) return 'was unchanged';
  return `${cents > 0 ? 'rose' : 'fell'} by ${formatMoney(Math.abs(cents))}`;
}

const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function labelDate(date) {
  return shortDate.format(new Date(date));
}

function scope(report) {
  const { filters, start, end, channels } = report;
  const dates = filters.day ? `on ${labelDate(filters.day)}` : `from ${labelDate(start)} to ${labelDate(end)}`;
  return `${filters.channel === 'all' ? 'all channels' : channels[0].label} ${dates}`;
}

function orderCount(count) {
  return `${count} ${count === 1 ? 'order' : 'orders'}`;
}

export function revenueAnswer(report, scoped = false) {
  if (!report.rows.length) {
    return {
      title: 'No orders in this selection',
      text: `There are no matching orders for ${scope(report)}. Broaden the filters in the sales report to explore another comparison.`,
      hasEvidence: true,
    };
  }

  const { revenueCents, deltaCents, channels, filters } = report;
  const selection = scoped ? ` for ${scope(report)}` : '';
  let text = `Revenue${selection} ${changeText(deltaCents)} against the previous period, reaching ${formatMoney(revenueCents)} from ${orderCount(report.rows.length)}.`;
  if (filters.channel === 'all' && deltaCents !== 0) {
    const ranked = [...channels].sort((a, b) => deltaCents > 0 ? b.deltaCents - a.deltaCents : a.deltaCents - b.deltaCents);
    const driver = ranked[0];
    text += ` ${driver.label} made the largest contribution to the change. Its revenue ${changeText(driver.deltaCents)}.`;
  }
  return { title: 'Revenue comparison', text, hasEvidence: true, showChart: true };
}

function metricFor(subject) {
  if (/^((how|why) did (sales|revenue) (change|drop|fall|decline|increase|rise)( this period)?|what changed( in sales)?)$/.test(subject)) return 'revenue';
  if (/^(explain (this chart|the (sales|revenue) change)|compare (sales|revenue)( (by|across) periods?)?|summarize (sales|this report))$/.test(subject)) return 'revenue';
  if (/^((what (was|were|is|are)|how much) (the |our )?)?(total )?(revenue|sales)$/.test(subject)) return 'revenue';
  if (/^(which channel (led sales|performed best)|what (is|was) (the )?(top|best)( sales)? channel|top channel|compare (sales )?channels)$/.test(subject)) return 'channels';
  if (/^((what (is|was) (the |our )?)?average order (value|size)|aov)$/.test(subject)) return 'average';
  if (/^(how many orders( were there| did we (get|receive))?|order count|count (the )?orders)$/.test(subject)) return 'count';
  if (/^((which|what) day (had (the )?(highest|most) (sales|revenue)|performed best)|(what (was|is) (our |the )?)?(best|top|highest)( sales| revenue)? day)$/.test(subject)) return 'peak';
}

function metricAnswer(metric, report) {
  if (metric === 'count') {
    return {
      title: 'Order count',
      text: `We recorded ${orderCount(report.rows.length)} for ${scope(report)} and ${orderCount(report.previousRows.length)} in the previous period.`,
      hasEvidence: true,
    };
  }
  if (!report.rows.length || metric === 'revenue') return revenueAnswer(report, true);
  if (metric === 'channels') {
    const top = [...report.channels].sort((a, b) => b.revenueCents - a.revenueCents)[0];
    const share = (100 * top.revenueCents / report.revenueCents).toFixed(1);
    const text = report.channels.length === 1
      ? `Sales for ${scope(report)} totaled ${formatMoney(top.revenueCents)}. Select all channels to compare channel rankings.`
      : `${top.label} generated ${formatMoney(top.revenueCents)}, or ${share}% of revenue for ${scope(report)}. Its revenue ${changeText(top.deltaCents)} against the previous period.`;
    return { title: 'Sales by channel', text, hasEvidence: true, channel: top.key };
  }
  if (metric === 'average') {
    const average = Math.round(report.revenueCents / report.rows.length);
    return {
      title: 'Average order value',
      text: `The average order was ${formatMoney(average)} for ${scope(report)}, calculated from ${formatMoney(report.revenueCents)} in revenue across ${orderCount(report.rows.length)}.`,
      hasEvidence: true,
    };
  }
  if (metric === 'peak') {
    const best = report.days.reduce((a, b) => a.revenueCents >= b.revenueCents ? a : b);
    const count = report.rows.filter(row => row.date === best.date).length;
    const lead = report.days.length === 1
      ? `Only one day is selected for ${scope(report)}.`
      : `For ${scope(report)}, revenue peaked on ${labelDate(best.date)}.`;
    return {
      title: report.days.length === 1 ? 'Daily sales' : 'Best sales day',
      text: `${lead} Sales totaled ${formatMoney(best.revenueCents)} across ${orderCount(count)}.`,
      hasEvidence: true,
      filters: { ...report.filters, day: best.date },
    };
  }
}

// Only look up orders in the report's selected period, channel and day.
function orderAnswer(id, report) {
  const row = report.rows.find(order => order.id === id);
  if (!row) {
    return { title: 'Order not found', text: `${id} is outside the results for ${scope(report)}. Try another report or search the workspace for this order.` };
  }
  const channel = report.channels.find(item => item.key === row.channel);
  return {
    title: `Order ${row.id}`,
    text: `${row.customer} ordered ${row.quantity} × ${row.product} on ${labelDate(row.date)} through ${channel.label}. The total was ${formatMoney(row.amountCents)}.`,
    hasEvidence: true,
    orderId: row.id,
  };
}

const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const channelKeys = { online: 'online', 'online store': 'online', retail: 'retail', partner: 'partner', partners: 'partner', 'all channels': 'all' };

export function localAnswer(question, report, previous) {
  const last = previous?.answer;
  const subject = question.trim().toLowerCase().replace(/[?.!]+$/g, '').replace(/\s+/g, ' ');
  const filters = normalizeFilters(last?.filters || report.filters);
  const order = subject.match(/^(?:(?:show(?: me)?|find|look up|tell me about) )?(?:order )?(ord-\d+)$/);
  if (order) return { filters, ...orderAnswer(order[1].toUpperCase(), getReport(filters)) };

  // Remove only supported qualifiers. Anything left must match a known metric.
  const originalPeriod = filters.period;
  let weekday;
  const metricText = subject
    .replace(/^(?:and |what about |how about )/, '')
    .replace(/\b(?:(?:in|for|from|through) )?(?:the )?(online(?: store)?|retail|partners?|all channels|that channel)\b/, (_, channel) => {
      if (channel === 'that channel' && !last?.channel) return channel;
      filters.channel = channelKeys[channel] || last.channel;
      return '';
    })
    .replace(/\b(?:(?:in|for|during) )?(?:the )?(last|prior|previous|this|current) week\b/, (_, period) => {
      filters.period = ['this', 'current'].includes(period) ? 'week' : 'prior';
      return '';
    })
    .replace(/\b(?:for )?(?:the )?(whole|full) week\b/, () => {
      filters.day = '';
      return '';
    })
    .replace(/\b(?:on |for )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/, (_, day) => {
      weekday = weekdays.indexOf(day);
      return '';
    })
    .trim().replace(/\s+/g, ' ');
  const metric = !metricText && subject ? last?.metric || 'revenue' : metricFor(metricText);
  // A repeat ranking should compare the whole week, not just the previous winner.
  if (last?.metric === 'peak' && metric === 'peak') filters.day = '';
  if (weekday !== undefined || (filters.day && filters.period !== originalPeriod)) {
    const week = getReport({ period: filters.period });
    const index = weekday ?? (new Date(filters.day).getUTCDay() + 6) % 7;
    filters.day = week.days[index].date;
  }

  if (metric) {
    const selected = getReport(filters);
    const answer = metricAnswer(metric, selected);
    // A single-day result has no ranking. Keep that day on later channel changes.
    const nextMetric = metric === 'peak' && selected.filters.day ? 'revenue' : metric;
    if (answer) return { metric: nextMetric, filters: selected.filters, ...answer };
  }
  return {
    title: 'Insufficient data',
    text: 'Ask about revenue, the leading channel, average order value, order count, the best sales day or an order ID. Follow up with “What about Retail?” or “And last week?”',
  };
}

// A connected service supplies text only. Source links always target the local report.
export async function serverAnswer(endpoint, question, report, signal) {
  const url = new URL(endpoint, window.location.href);
  if (!['http:', 'https:'].includes(url.protocol) || url.origin !== window.location.origin || url.username || url.password) {
    throw new Error('The analyst endpoint must use the same origin as the report.');
  }
  const response = await fetch(url.href, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    redirect: 'error',
    signal,
    body: JSON.stringify({
      question,
      filters: report.filters,
      summary: {
        currentCents: report.revenueCents,
        previousCents: report.previousRevenueCents,
        orderCount: report.rows.length,
        previousOrderCount: report.previousRows.length,
      },
    }),
  });
  if (!response.ok) throw new Error('The analyst service could not complete this request.');
  const payload = await response.json();
  if (typeof payload?.answer !== 'string' || !payload.answer.trim()) {
    throw new Error('The analyst service returned an empty answer.');
  }
  return { title: 'Analyst response', text: payload.answer.trim(), hasEvidence: true };
}
