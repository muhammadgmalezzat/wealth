// Phase 5b of docs/architecture/PROFESSIONAL_ANALYTICS_AND_COMPARISON_DESIGN.md: health indicators (no composite score)
// and the deterministic insights engine. Every rule fires at its boundary and not just below it; the numbers reconcile
// with the cards they cite; no insight on missing data. Synthetic data only. Run with: npm run test:logic
/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import * as hui from '@/components/analytics/healthUi';
import { chipScrollOffset } from '@/components/ui/chipScroll';
import { insightCopy } from '@/components/analytics/insightsUi';
import * as analytics from '@/store/analytics';
import { cashflowChart } from '@/store/cashflowCharts';
import { comparePeriods } from '@/store/comparison';
import { completeMonthsBefore, healthView, type IndicatorId } from '@/store/health';
import { insightsFor, OVERVIEW_INSIGHTS, RULE_ORDER, type InsightId, type InsightItem } from '@/store/insights';
import { overview } from '@/store/overview';
import { resolvePeriodChoice, type PeriodPreset } from '@/store/periods';
import { planProgress } from '@/store/planning';
import type { FinanceState, Fund, MonthlyPlan } from '@/store/types';
import { account, baseState, expense, findNonFinite, flowWorld, income, movement, recordOn, T0 } from './fixtures/synthetic';

const NOW = new Date(2026, 10, 26, 12, 0);
const strip = (text: string) => text.replace(/[⁦-⁩‎]/g, '');

// One EGP account of 10,000 from 1 Aug (the tracking start); nothing else.
const world = (extra: Partial<FinanceState> = {}): FinanceState => ({ ...baseState(), accounts: [account('a-egp', 'EGP', 10_000, { openingDate: '2026-08-01' })], ...extra });
const periodOf = (s: FinanceState, preset: PeriodPreset = 'month') => resolvePeriodChoice(s, { preset }, NOW);
const run = (s: FinanceState, store: ReturnType<typeof recordOn> | null = null, preset: PeriodPreset = 'month', currency = 'EGP'): InsightItem[] =>
  insightsFor(s, { period: periodOf(s, preset), alignment: 'elapsed', currency, now: NOW, dailyStore: store });
const find = (items: InsightItem[], id: InsightId) => items.find((i) => i.id === id);
const health = (s: FinanceState, store: ReturnType<typeof recordOn> | null = null, preset: PeriodPreset = 'month', currency = 'EGP') =>
  healthView(s, { period: periodOf(s, preset), alignment: 'elapsed', currency, now: NOW, dailyStore: store });
const indicator = (s: FinanceState, id: IndicatorId, store: ReturnType<typeof recordOn> | null = null) => health(s, store).indicators.find((i) => i.id === id)!;
const fund = (id: string, extra: Partial<Fund> = {}): Fund => ({ id, name: id, type: 'goal', targetAmount: 10_000, currency: 'EGP', priority: 1, linkedHoldingIds: [], createdAt: T0, updatedAt: T0, ...extra });
const plan = (month: string, lines: MonthlyPlan['lines']): MonthlyPlan => ({ id: `plan-${month}`, month, currency: 'EGP', expectedIncome: 20_000, lines, fundContributions: [], createdAt: T0, updatedAt: T0 });
const NAMES = { category: (id: string) => id, account: (id: string) => id };

// --- Rules at their boundaries --------------------------------------------------------------------------------------------

describe('insight rules: fire at the boundary, not just below it', () => {
  it('cash-flow warning: the latest complete month (October) in deficit by 0.01 fires; at 0 it does not', () => {
    const at = (spent: number) => world({ transactions: [income('i-oct', '2026-10-01', 1_000), expense('e-oct', spent, '2026-10-10')] });
    const fired = find(run(at(1_000.01)), 'cashflow_warning')!;
    assert.ok(fired);
    assert.equal(find(run(at(1_000)), 'cashflow_warning'), undefined);
    // Reconciles with «التدفق الشهري»'s October bar.
    const bar = cashflowChart(at(1_000.01), periodOf(at(1_000.01)), { currency: 'EGP', unit: 'month', minMonths: 6, followPeriod: false }).buckets.find((b) => b.key === '2026-10')!;
    assert.deepEqual([fired.numbers.income, fired.numbers.expense, fired.numbers.net], [bar.income, bar.expense, bar.net]);
  });

  it('budget overrun: a line over its limit by 0.01 fires; exactly at the limit it does not', () => {
    const at = (spent: number) =>
      world({ transactions: [expense('e-g', spent, '2026-11-10')], monthlyPlans: [plan('2026-11', [{ categoryId: 'cat-essentials-groceries', limit: 3_000, kind: 'flexible' }])] });
    const fired = find(run(at(3_000.01)), 'budget_overrun')!;
    assert.ok(fired);
    assert.equal(find(run(at(3_000)), 'budget_overrun'), undefined);
    const line = planProgress(at(3_000.01), '2026-11')!.lines[0];
    assert.deepEqual([fired.numbers.topLimit, fired.numbers.topSpent, fired.numbers.topOver], [line.limit, line.spent, -line.remaining]);
    assert.equal(find(run(world({ transactions: [expense('e-g', 9_000, '2026-11-10')] })), 'budget_overrun'), undefined); // no plan
  });

  it('liquidity drop: liquid money −20 % between two recorded ends fires; −19.99 % does not; no record, nothing', () => {
    const at = (spent: number) => world({ transactions: [expense('e-n', spent, '2026-11-05')] });
    const store = (s: FinanceState) => recordOn(s, '2026-10-26');
    const s20 = at(2_000);
    const fired = find(run(s20, store(s20)), 'liquidity_drop')!;
    assert.ok(fired);
    assert.equal(fired.numbers.previous, 10_000);
    assert.equal(fired.numbers.current, 8_000);
    const s19 = at(1_999);
    assert.equal(find(run(s19, store(s19)), 'liquidity_drop'), undefined);
    assert.equal(find(run(s20, null), 'liquidity_drop'), undefined);
    // The same two numbers as the Overview's liquid figure at both ends.
    const o = overview(s20, { period: periodOf(s20), alignment: 'elapsed', currency: 'EGP', now: NOW, dailyStore: store(s20) });
    assert.equal(o.current.metrics.liquid.value, fired.numbers.current);
    assert.equal(o.previous!.metrics.liquid.value, fired.numbers.previous);
  });

  it('liquidity drop: a large reservation with no spending does NOT fire (free money falls, liquid does not)', () => {
    const s = world({ funds: [fund('f-home')], reservationMovements: [movement('m-big', 'reserve', 9_000, '2026-11-05', { fundId: 'f-home' })] });
    // Recorded on 26 Oct as the app saw it then: the reservation (made 5 Nov) did not exist yet.
    const store = recordOn({ ...s, reservationMovements: [] }, '2026-10-26');
    const before = overview(s, { period: periodOf(s), alignment: 'elapsed', currency: 'EGP', now: NOW, dailyStore: store }).previous!.metrics;
    assert.equal(before.freeMoney.value, 10_000);
    const o = overview(s, { period: periodOf(s), alignment: 'elapsed', currency: 'EGP', now: NOW, dailyStore: store });
    // Free money fell 90 % …
    assert.equal(o.current.metrics.freeMoney.value, 1_000);
    // … but the money is all still there.
    assert.equal(o.current.metrics.liquid.value, 10_000);
    assert.equal(find(run(s, store), 'liquidity_drop'), undefined);
  });

  it('goal delay: projected after its date fires (with the projection\'s numbers); a reached goal does not', () => {
    const slow = world({
      funds: [fund('f-car', { deadline: '2027-01-31' })],
      reservationMovements: [movement('m1', 'reserve', 100, '2026-10-05', { fundId: 'f-car' })],
    });
    const fired = find(run(slow), 'goal_delay')!;
    assert.ok(fired);
    const p = analytics.fundsProjection(slow, NOW)[0];
    assert.equal(fired.numbers.reason, 'late');
    assert.equal(fired.numbers.projectedDate, p.projectedDate);
    assert.equal(fired.numbers.dueDate, '2027-01-31');
    const done = { ...slow, reservationMovements: [movement('m1', 'reserve', 10_000, '2026-10-05', { fundId: 'f-car' })] };
    assert.equal(find(run(done), 'goal_delay'), undefined);
    assert.equal(find(run({ ...slow, funds: [fund('f-car')] }), 'goal_delay'), undefined); // no date: no delay
  });

  it('emergency coverage: under 1 month of essentials fires; exactly 1 month does not; no fund, nothing', () => {
    const at = (saved: number) =>
      world({
        transactions: [expense('e-oct', 3_000, '2026-10-10')],
        funds: [fund('f-em', { type: 'emergency' })],
        reservationMovements: [movement('m-em', 'reserve', saved, '2026-11-02', { fundId: 'f-em' })],
      });
    const fired = find(run(at(2_999.99)), 'emergency_coverage')!;
    assert.ok(fired);
    assert.equal(find(run(at(3_000)), 'emergency_coverage'), undefined);
    const ind = indicator(at(2_999.99), 'emergencyCoverage');
    assert.equal(fired.numbers.months, ind.value.value);
    assert.equal(fired.numbers.saved, 2_999.99);
    assert.equal(fired.numbers.averageEssentials, 3_000);
    const none = world({ transactions: [expense('e-oct', 3_000, '2026-10-10')] });
    assert.equal(find(run(none), 'emergency_coverage'), undefined);
  });

  it('spending trend: +10 % against the same days of last month fires; +9.999 % does not', () => {
    const at = (nov: number) => world({ transactions: [expense('e-oct', 1_000, '2026-10-10'), expense('e-nov', nov, '2026-11-10')] });
    const fired = find(run(at(1_100)), 'spending_trend')!;
    assert.ok(fired);
    assert.equal(find(run(at(1_099.99)), 'spending_trend'), undefined);
    // = the Overview's spending card and its change.
    const c = comparePeriods(at(1_100), { current: periodOf(at(1_100)), alignment: 'elapsed', currency: 'EGP', includeOneTime: true });
    assert.deepEqual([fired.numbers.previous, fired.numbers.current, fired.numbers.delta, fired.numbers.pct], [c.metrics.expense.previous.value, c.metrics.expense.current.value, c.metrics.expense.delta, c.metrics.expense.pct]);
    assert.equal(fired.numbers.aligned, 'yes');
  });

  it('spending trend needs 7 tracked days on both sides', () => {
    const early = new Date(2026, 10, 5, 12);
    const s = world({ transactions: [expense('e-oct', 1_000, '2026-10-02'), expense('e-nov', 5_000, '2026-11-02')] });
    const items = insightsFor(s, { period: resolvePeriodChoice(s, { preset: 'month' }, early), alignment: 'elapsed', currency: 'EGP', now: early, dailyStore: null });
    assert.equal(find(items, 'spending_trend'), undefined);
    assert.equal(find(items, 'category_increase'), undefined);
  });

  it('category increase: +20 % (and ≥ 5 % of spending) fires; +19.999 % does not; a new category never does', () => {
    const at = (nov: number) =>
      world({ transactions: [expense('e-oct', 1_000, '2026-10-10'), expense('e-nov', nov, '2026-11-10'), expense('e-new', 50, '2026-11-11', { categoryId: 'cat-lifestyle-dining' })] });
    const fired = find(run(at(1_200)), 'category_increase')!;
    assert.ok(fired);
    assert.equal(fired.numbers.categoryId, 'cat-essentials-groceries');
    assert.equal(fired.numbers.delta, 200);
    assert.equal(find(run(at(1_199.99)), 'category_increase'), undefined);
    // The same change as «الإنفاق»'s ranked list.
    const c = comparePeriods(at(1_200), { current: periodOf(at(1_200)), alignment: 'elapsed', currency: 'EGP', includeOneTime: true });
    assert.equal(c.categories.find((x) => x.categoryId === 'cat-essentials-groceries')!.change.pct, fired.numbers.pct);
  });

  it('savings change: 5 points from your own average fires; less does not; one month with income, nothing', () => {
    const at = (novSpent: number) => world({ transactions: [income('i-oct', '2026-10-01', 1_000), expense('e-oct', 500, '2026-10-10'), income('i-nov', '2026-11-01', 1_000), expense('e-nov', novSpent, '2026-11-10')] });
    const gapOf = (s: FinanceState) => {
      const h = analytics.monthlyTrend(s, { period: analytics.resolvePeriod(s, 'sinceStart', NOW), currency: 'EGP', includeOneTime: true });
      const rate = comparePeriods(s, { current: periodOf(s), alignment: 'elapsed', currency: 'EGP', includeOneTime: true }).current.metrics.savingsRate.value!;
      return rate - h.averageSavingsRate!;
    };
    const big = at(300);
    assert.ok(Math.abs(gapOf(big)) >= 0.05);
    assert.ok(find(run(big), 'savings_change'));
    const small = at(480);
    assert.ok(Math.abs(gapOf(small)) < 0.05);
    assert.equal(find(run(small), 'savings_change'), undefined);
    const oneMonth = world({ transactions: [income('i-nov', '2026-11-01', 1_000), expense('e-nov', 100, '2026-11-10')] });
    assert.equal(find(run(oneMonth), 'savings_change'), undefined);
  });

  it('recurring change: the latest amount ±10 % from the previous fires; 9.99 % does not', () => {
    const at = (latest: number) =>
      world({ transactions: [expense('r-1', 100, '2026-10-05', { recurringRuleId: 'rule-net' }), expense('r-2', latest, '2026-11-05', { recurringRuleId: 'rule-net' })] });
    const fired = find(run(at(110)), 'recurring_change')!;
    assert.ok(fired);
    assert.deepEqual([fired.numbers.previous, fired.numbers.latest, fired.numbers.previousDate, fired.numbers.latestDate], [100, 110, '2026-10-05', '2026-11-05']);
    assert.ok(find(run(at(90)), 'recurring_change'));
    assert.equal(find(run(at(109.99)), 'recurring_change'), undefined);
    // Only one occurrence: nothing to compare.
    assert.equal(find(run(world({ transactions: [expense('r-2', 500, '2026-11-05', { recurringRuleId: 'rule-net' })] })), 'recurring_change'), undefined);
  });

  it('asset concentration: «الثروة»\'s own note (≥ 50 %, two items) fires; an even split does not', () => {
    const skew = world({ accounts: [account('a-big', 'EGP', 90_000), account('a-small', 'EGP', 10_000, { type: 'cash' })] });
    const fired = find(run(skew), 'asset_concentration')!;
    assert.ok(fired);
    assert.equal(fired.numbers.tenths, 900);
    // Three accounts of three types: no class and no account holds half.
    const even = world({ accounts: [account('a-1', 'EGP', 50_000), account('a-2', 'EGP', 50_000, { type: 'cash' }), account('a-3', 'EGP', 50_000, { type: 'wallet' })] });
    assert.equal(find(run(even), 'asset_concentration'), undefined);
  });

  it('one-time: 10 % of the period\'s spending fires; 9.999 % does not', () => {
    const at = (once: number) => world({ transactions: [expense('e-n', 1_000 - once, '2026-11-10'), expense('e-o', once, '2026-11-11', { oneTime: true })] });
    assert.ok(find(run(at(100)), 'one_time'));
    assert.equal(find(run(at(99.99)), 'one_time'), undefined);
  });

  it('net worth milestone: crossing 100,000 upward from the first recorded day fires; 99,999.99 does not; no record, nothing', () => {
    const at = (gain: number) => ({ ...world(), accounts: [account('a-egp', 'EGP', 99_999, { openingDate: '2026-08-01' })], transactions: [income('i', '2026-11-21', gain)] });
    const s = at(1);
    const fired = find(run(s, recordOn(s, '2026-11-20')), 'net_worth_milestone')!;
    assert.ok(fired);
    assert.deepEqual([fired.numbers.milestone, fired.numbers.from, fired.numbers.current], [100_000, 99_999, 100_000]);
    const under = at(0.99);
    assert.equal(find(run(under, recordOn(under, '2026-11-20')), 'net_worth_milestone'), undefined);
    assert.equal(find(run(s, null), 'net_worth_milestone'), undefined);
  });
});

// --- Missing data, ranking, copy ------------------------------------------------------------------------------------------

describe('no insight on missing data', () => {
  it('an empty ledger gives none', () => {
    assert.deepEqual(run(world()), []);
  });

  it('a period before tracking gives no flow insight', () => {
    const s = flowWorld();
    const p = resolvePeriodChoice(s, { preset: 'custom', custom: { from: '2026-01-01', to: '2026-01-31' } }, NOW);
    const items = insightsFor(s, { period: p, alignment: 'elapsed', currency: 'EGP', now: NOW, dailyStore: null });
    for (const id of ['spending_trend', 'category_increase', 'savings_change', 'one_time', 'recurring_change', 'net_worth_milestone'] as InsightId[]) assert.equal(find(items, id), undefined, id);
  });

  it('no NaN / Infinity in any insight or indicator, every preset × currency', () => {
    const s = flowWorld();
    for (const preset of ['month', 'lastMonth', 'thisWeek', '3m', '12m', 'sinceStart', 'payCycle'] as PeriodPreset[]) {
      for (const currency of ['EGP', 'SAR', 'USD']) {
        assert.equal(findNonFinite(run(s, null, preset, currency)), null, `${preset} ${currency}`);
        assert.equal(findNonFinite(health(s, null, preset, currency).indicators), null, `${preset} ${currency}`);
      }
    }
  });
});

describe('ranking and the Overview cut', () => {
  it('ranked by the fixed rule order; the Overview shows the first 3', () => {
    const s = world({
      accounts: [account('a-big', 'EGP', 90_000, { openingDate: '2026-08-01' }), account('a-small', 'EGP', 10_000, { type: 'cash' })],
      transactions: [
        income('i-oct', '2026-10-01', 1_000),
        expense('e-oct', 2_000, '2026-10-10', { accountId: 'a-big' }),
        expense('e-nov', 3_000, '2026-11-10', { accountId: 'a-big' }),
        expense('e-once', 600, '2026-11-11', { accountId: 'a-big', oneTime: true, categoryId: 'cat-lifestyle-gadgets' }),
      ],
      monthlyPlans: [plan('2026-11', [{ categoryId: 'cat-essentials-groceries', limit: 1_000, kind: 'flexible' }])],
    });
    const items = run(s);
    const ids = items.map((i) => i.id);
    assert.deepEqual(ids, [...ids].sort((a, b) => RULE_ORDER.indexOf(a) - RULE_ORDER.indexOf(b)));
    assert.ok(items.length > OVERVIEW_INSIGHTS);
    assert.deepEqual(items.slice(0, OVERVIEW_INSIGHTS).map((i) => i.id), ['cashflow_warning', 'budget_overrun', 'spending_trend']);
  });

  it('deterministic: same input, same output', () => {
    const s = flowWorld();
    assert.deepEqual(run(s), run(structuredClone(s)));
  });
});

describe('insight copy: numbers in the headline, no advice, no automatic action', () => {
  const BANNED = ['لازم', 'المفروض', 'ننصح', 'استثمر', 'حوّل', 'انقل', 'هنحوّل', 'هيتنقل'];
  it('every fired rule has a headline with its numbers and an explanation', () => {
    const cases: FinanceState[] = [
      world({ transactions: [income('i-oct', '2026-10-01', 1_000), expense('e-oct', 1_500, '2026-10-10'), expense('e-nov', 3_000, '2026-11-10')], monthlyPlans: [plan('2026-11', [{ categoryId: 'cat-essentials-groceries', limit: 1_000, kind: 'flexible' }])] }),
      world({ transactions: [expense('r-1', 100, '2026-10-05', { recurringRuleId: 'x' }), expense('r-2', 150, '2026-11-05', { recurringRuleId: 'x' }), expense('o', 100, '2026-11-06', { oneTime: true })] }),
      world({ accounts: [account('a-big', 'EGP', 90_000), account('a-small', 'EGP', 10_000, { type: 'cash' })] }),
    ];
    let seen = 0;
    for (const s of cases) {
      for (const item of run(s)) {
        const copy = insightCopy(item, NAMES);
        assert.ok(copy.headline.length > 0 && copy.explanation.length > 0, item.id);
        for (const w of BANNED) assert.ok(!`${copy.headline} ${copy.explanation} ${copy.action ?? ''}`.includes(w), `${item.id}: ${w}`);
        seen += 1;
      }
    }
    assert.ok(seen >= 5);
  });

  it('the budget headline quotes the line\'s spent and limit', () => {
    const s = world({ transactions: [expense('e-g', 3_500, '2026-11-10')], monthlyPlans: [plan('2026-11', [{ categoryId: 'cat-essentials-groceries', limit: 3_000, kind: 'flexible' }])] });
    const copy = insightCopy(find(run(s), 'budget_overrun')!, NAMES);
    assert.equal(strip(copy.headline), '«cat-essentials-groceries» عدّى حده: ج.م 3,500 من ج.م 3,000');
  });
});

// --- Health indicators ----------------------------------------------------------------------------------------------------

describe('health indicators: formulas and reconciliation', () => {
  it('savings rate = the comparison\'s; the D4 line only when some spending came from funds', () => {
    const s = flowWorld();
    const ind = indicator(s, 'savingsRate');
    const c = comparePeriods(s, { current: periodOf(s), alignment: 'elapsed', currency: 'EGP', includeOneTime: true });
    assert.equal(ind.value.value, c.current.metrics.savingsRate.value);
    assert.equal(ind.second!.value, c.current.metrics.savingsRateExFundSpending.value);
    assert.equal(ind.change.tone, 'neutral');
    const noFunds = { ...s, reservationMovements: s.reservationMovements.filter((m) => m.kind !== 'spend') };
    assert.equal(indicator(noFunds, 'savingsRate').second, null);
  });

  it('liquidity coverage = the Overview\'s free money ÷ average spending of complete months (one-time left out)', () => {
    const s = world({ transactions: [expense('e-aug', 2_000, '2026-08-10'), expense('e-sep', 4_000, '2026-09-10'), expense('e-oct', 3_000, '2026-10-10'), expense('e-once', 9_000, '2026-10-12', { oneTime: true })] });
    assert.deepEqual(completeMonthsBefore(s, '2026-11-26', '2026-11-26'), ['2026-08', '2026-09', '2026-10']);
    const ind = indicator(s, 'liquidityCoverage');
    const free = overview(s, { period: periodOf(s), alignment: 'elapsed', currency: 'EGP', now: NOW, dailyStore: null }).current.metrics.freeMoney.value!;
    assert.equal(ind.inputs.freeMoney, free);
    assert.equal(ind.inputs.averageSpending, 3_000);
    assert.equal(ind.value.value, free / 3_000);
    // No complete month: no value (never a division by zero).
    const fresh = { ...world(), settings: { ...world().settings, trackingStartDate: '2026-11-03' } };
    assert.equal(indicator(fresh, 'liquidityCoverage').value.value, null);
  });

  it('a month partly before tracking is not complete', () => {
    const s = { ...world(), settings: { ...world().settings, trackingStartDate: '2026-08-15' } };
    assert.deepEqual(completeMonthsBefore(s, '2026-11-26', '2026-11-26'), ['2026-09', '2026-10']);
  });

  it('emergency coverage: hidden without an emergency fund; = funds ÷ the runway\'s average essentials', () => {
    const s = world({ transactions: [expense('e-oct', 3_000, '2026-10-10')] });
    assert.equal(indicator(s, 'emergencyCoverage').hidden, 'no_emergency_fund');
    const with_ = { ...s, funds: [fund('f-em', { type: 'emergency' })], reservationMovements: [movement('m', 'reserve', 4_500, '2026-11-02', { fundId: 'f-em' })] };
    const ind = indicator(with_, 'emergencyCoverage');
    assert.equal(ind.hidden, null);
    assert.equal(ind.value.value, 1.5);
    assert.equal(ind.inputs.averageEssentials, analytics.runway(with_, 'EGP', NOW).avgEssentials);
    assert.equal(ind.change.delta, null);
  });

  it('essential coverage = income ÷ essentials (the categories\' bucket)', () => {
    const s = world({ transactions: [income('i', '2026-11-01', 9_000), expense('e', 3_000, '2026-11-05'), expense('l', 1_000, '2026-11-06', { categoryId: 'cat-lifestyle-dining' })] });
    const ind = indicator(s, 'essentialCoverage');
    assert.equal(ind.value.value, 3);
    assert.equal(indicator(world({ transactions: [expense('e', 3_000, '2026-11-05')] }), 'essentialCoverage').value.reason, 'no_income');
  });

  it('budget adherence: hidden without plans; kept lines ÷ lines', () => {
    assert.equal(indicator(world(), 'budgetAdherence').hidden, 'no_plans');
    const s = world({
      transactions: [expense('e-g', 3_500, '2026-11-10'), expense('e-d', 100, '2026-11-11', { categoryId: 'cat-lifestyle-dining' })],
      monthlyPlans: [plan('2026-11', [{ categoryId: 'cat-essentials-groceries', limit: 3_000, kind: 'flexible' }, { categoryId: 'cat-lifestyle-dining', limit: 500, kind: 'flexible' }])],
    });
    const ind = indicator(s, 'budgetAdherence');
    assert.deepEqual([ind.inputs.kept, ind.inputs.lines, ind.value.value], [1, 2, 0.5]);
  });

  it('cash-flow consistency = «التدفق الشهري»\'s surplus / deficit counts', () => {
    const s = world({ transactions: [income('a', '2026-08-01', 1_000), expense('b', 500, '2026-08-05'), income('c', '2026-09-01', 1_000), expense('d', 1_500, '2026-09-05'), income('e', '2026-10-01', 1_000)] });
    const ind = indicator(s, 'cashflowConsistency');
    const chart = cashflowChart(s, periodOf(s), { currency: 'EGP', unit: 'month', minMonths: 6, followPeriod: false });
    assert.deepEqual([ind.inputs.surplus, ind.inputs.deficit, ind.inputs.complete], [chart.positive, chart.negative, chart.completeCount]);
    assert.deepEqual([ind.inputs.surplus, ind.inputs.deficit], [2, 1]);
  });

  it('goal progress: hidden without dated goals; on track ÷ dated goals', () => {
    assert.equal(indicator(world({ funds: [fund('g')] }), 'goalProgress').hidden, 'no_goals_with_date');
    const s = world({
      funds: [fund('ok', { deadline: '2027-12-31', targetAmount: 1_000 }), fund('late', { deadline: '2027-01-31' })],
      reservationMovements: [movement('m1', 'reserve', 1_000, '2026-10-05', { fundId: 'ok' }), movement('m2', 'reserve', 100, '2026-10-05', { fundId: 'late' })],
    });
    const ind = indicator(s, 'goalProgress');
    assert.deepEqual([ind.inputs.onTrack, ind.inputs.goals, ind.value.value], [1, 2, 0.5]);
  });

  it('every change is neutral (no good / bad), and the copy never judges', () => {
    const s = flowWorld();
    for (const ind of health(s).indicators) {
      assert.equal(ind.change.tone, 'neutral', ind.id);
      const words = `${hui.valueText(ind)} ${hui.changeText(ind)} ${hui.EXPLAIN[ind.id].measures} ${hui.EXPLAIN[ind.id].why}`;
      for (const w of ['ممتاز', 'سيء', 'وحش', 'كويس', 'لازم', 'المفروض']) assert.ok(!words.includes(w), `${ind.id}: ${w}`);
    }
  });

  it('copy: values per unit', () => {
    const s = world({ transactions: [income('i', '2026-11-01', 9_000), expense('e', 3_000, '2026-11-05')] });
    assert.equal(strip(hui.valueText(indicator(s, 'essentialCoverage'))), '3×');
    assert.equal(strip(hui.valueText(indicator(s, 'savingsRate'))), '66.7%');
  });
});

describe('section chips: horizontal scroll offset (RTL by row-reverse)', () => {
  it('centres the selected chip, clamped to the scrollable range', () => {
    // content 600 wide, viewport 300: the first chip sits at the right end (x 520..600).
    assert.equal(chipScrollOffset(520, 80, 300, 600), 300); // clamped to the max: shows the right end
    assert.equal(chipScrollOffset(0, 80, 300, 600), 0); // the last chip, at the left end
    assert.equal(chipScrollOffset(260, 80, 300, 600), 150); // centred
  });
  it('content narrower than the viewport, or sizes not known yet: 0, never NaN', () => {
    assert.equal(chipScrollOffset(100, 80, 400, 300), 0);
    assert.equal(chipScrollOffset(100, 80, 0, 300), 0);
    assert.equal(chipScrollOffset(Number.NaN, 80, 300, 600), 0);
  });
});
