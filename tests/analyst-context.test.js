import { describe, expect, it } from 'vitest';
import { localAnswer } from '../src/assets/scripts/2026/analyst-answers.js';
import { getReport } from '../src/assets/scripts/2026/sales-data.mjs';

function conversation(filters) {
  const report = getReport(filters);
  let previous;
  return question => {
    const answer = localAnswer(question, report, previous);
    // Exercise the same context after a save and reload.
    previous = JSON.parse(JSON.stringify({ question, answer }));
    return answer;
  };
}

describe('contextual sales questions', () => {
  it('carries forward the last metric and selection independently', () => {
    const ask = conversation();
    expect(ask('How many orders?').text).toContain('47 orders');
    expect(ask('What about Retail?').text).toContain('19 orders for Retail');
    const prior = ask('And last week?');
    expect(prior.text).toContain('17 orders for Retail');
    expect(prior.filters).toEqual({ period: 'prior', channel: 'retail', day: '' });
    const average = ask('What was our average order value?');
    expect(average.filters).toEqual(prior.filters);
    expect(average.text).toContain('$78.35');
    expect(ask('And all channels?').filters).toEqual({ ...prior.filters, channel: 'all' });
  });

  it('uses the corresponding weekday when changing weeks and recovers from empty selections', () => {
    const ask = conversation({ period: 'prior', day: '2026-11-29', channel: 'partner' });
    expect(ask('AOV').text).toContain('$115.50');
    const empty = ask('And this week?');
    expect(empty.title).toBe('No orders in this selection');
    expect(empty.filters).toEqual({ period: 'week', channel: 'partner', day: '2026-12-06' });
    const retail = ask('How about Retail?');
    expect(retail.text).toContain('$73.33');
    expect(retail.filters).toEqual({ ...empty.filters, channel: 'retail' });
    expect(ask('And last week?').filters.day).toBe('2026-11-29');
  });

  it('resolves a channel ranking without silently narrowing the next ranking', () => {
    const ask = conversation();
    expect(ask('Which channel led sales?').channel).toBe('partner');
    const prior = ask('What about last week?');
    expect(prior.channel).toBe('online');
    const count = ask('How many orders for that channel?');
    expect(count.text).toContain('42 orders');
    expect(count.filters).toEqual({ period: 'prior', channel: 'online', day: '' });
  });

  it('links to the peak day and compares the entire week for a second ranking', () => {
    const ask = conversation();
    const best = ask('Which day had the highest sales?');
    expect(best.filters.day).toBe('2026-12-04');
    expect(best.text).toContain('$917.50');
    const retail = ask('And retail?');
    expect(retail.filters).toEqual({ period: 'week', channel: 'retail', day: '2026-12-05' });
    expect(retail.text).toContain('$379.00');
    expect(ask('Order count').text).toContain('4 orders for Retail on Dec 5');
  });

  it('scopes an explicit day, period and channel to the indicated report', () => {
    const ask = conversation();
    const answer = ask('Revenue for online store on Monday last week');
    expect(answer.filters).toEqual({ period: 'prior', channel: 'online', day: '2026-11-23' });
    expect(answer.text).toContain('$416.50');
    expect(answer.showChart).toBe(true);
    expect(ask('And this week?').filters.day).toBe('2026-11-30');
  });

  it('keeps an explicit date on channel changes until the whole week is requested', () => {
    const ask = conversation({ day: '2026-12-05' });
    expect(ask('Best sales day').title).toBe('Daily sales');
    expect(ask('What about Retail?').filters.day).toBe('2026-12-05');
    const week = ask('For the whole week?');
    expect(week.filters).toEqual({ period: 'week', channel: 'retail', day: '' });
    expect(week.text).toContain('$1,388.00');
  });

  it('only links to an order inside the active selection', () => {
    const report = getReport({ period: 'prior', channel: 'partner' });
    const answer = localAnswer('Show me order ord-10522', report);
    expect(answer).toMatchObject({ orderId: 'ORD-10522', hasEvidence: true, filters: report.filters });
    expect(answer.text).toContain('Felt desk mat');
    expect(answer.text).toContain('$115.50');
    const outside = localAnswer('ORD-10522', getReport({ period: 'prior', channel: 'retail' }));
    expect(outside.hasEvidence).toBeFalsy();
    expect(outside.orderId).toBeUndefined();
  });

  it('does not present a partial match as a supported comparison', () => {
    for (const question of ['Predict Retail revenue', 'What about tomorrow?', 'What about that channel?', 'Sales next week']) {
      const answer = localAnswer(question, getReport());
      expect(answer.title).toBe('Insufficient data');
      expect(answer.hasEvidence).toBeFalsy();
    }
  });
});
