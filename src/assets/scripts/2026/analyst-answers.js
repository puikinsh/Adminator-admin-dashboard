import { formatMoney } from './sales-data.mjs';

export const questions = [
  'Why did sales change?',
  'Which channel led sales?',
  'What was the average order value?',
];

function changeText(cents) {
  if (!cents) return 'was unchanged';
  return `${cents > 0 ? 'rose' : 'fell'} by ${formatMoney(Math.abs(cents))}`;
}

export function revenueAnswer(report) {
  if (!report.rows.length) {
    return {
      title: 'No orders in this selection',
      text: 'There are no matching orders for this day and channel. Broaden the filters in the sales report to explore another comparison.',
      hasEvidence: true,
    };
  }

  const { revenueCents, deltaCents, channels, filters } = report;
  let text = `Revenue ${changeText(deltaCents)} against the previous period, reaching ${formatMoney(revenueCents)} from ${report.rows.length} orders.`;
  if (filters.channel === 'all' && deltaCents !== 0) {
    const ranked = [...channels].sort((a, b) => deltaCents > 0 ? b.deltaCents - a.deltaCents : a.deltaCents - b.deltaCents);
    const driver = ranked[0];
    text += ` ${driver.label} made the largest contribution to the change. Its revenue ${changeText(driver.deltaCents)}.`;
  }
  return { title: 'Revenue comparison', text, hasEvidence: true, showChart: true };
}

export function localAnswer(question, report) {
  const subject = question.trim().toLowerCase().replace(/[?.!]+$/g, '').replace(/\s+/g, ' ');
  if (/^(why did (sales|revenue) (change|drop|fall|decline|increase|rise)( this (week|period))?|explain (this chart|the (sales|revenue) change)|compare (sales|revenue)( (by|across) period(s)?)?|summarize (sales|this report)|what changed( in sales)?)$/.test(subject)) {
    return revenueAnswer(report);
  }

  if (/^(which channel (led sales|performed best)|what (is|was) (the )?(top|best)( sales)? channel|top channel|compare (sales )?channels)$/.test(subject)) {
    if (!report.rows.length) return revenueAnswer(report);
    const candidates = report.channels;
    const top = [...candidates].sort((a, b) => b.revenueCents - a.revenueCents)[0];
    const share = (100 * top.revenueCents / report.revenueCents).toFixed(1);
    const text = candidates.length === 1
      ? `${top.label} is the selected channel. It generated ${formatMoney(top.revenueCents)}. Select all channels in the sales report to compare channel rankings.`
      : `${top.label} generated ${formatMoney(top.revenueCents)}, or ${share}% of revenue in this selection. Its revenue ${changeText(top.deltaCents)} against the previous period.`;
    return { title: 'Sales by channel', text, hasEvidence: true, channel: top.key };
  }

  if (/^(what (is|was) (the )?average order (value|size)|average order (value|size)|aov)$/.test(subject)) {
    if (!report.rows.length) return revenueAnswer(report);
    const average = Math.round(report.revenueCents / report.rows.length);
    return {
      title: 'Average order value',
      text: `The average order was ${formatMoney(average)}, calculated from ${formatMoney(report.revenueCents)} in revenue across ${report.rows.length} orders.`,
      hasEvidence: true,
    };
  }

  if (/^(how many orders( were there| did we (get|receive))?|order count|count (the )?orders)$/.test(subject)) {
    return {
      title: 'Order count',
      text: `There were ${report.rows.length} orders in this selection and ${report.previousRows.length} in the previous period.`,
      hasEvidence: true,
    };
  }

  return {
    title: 'Insufficient data',
    text: 'The local demo answers questions about revenue changes, leading channels, average order value and order counts for the selected period. Try one of the suggested questions.',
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
