import { daysBetween, toDateKey } from '@/utils/dates';
import { roundIn, sumIn } from '@/utils/money';
import { fundsProjection, monthlyTrend, oneTimeSpend, resolvePeriod } from './analytics';
import { cashflowChart } from './cashflowCharts';
import { comparePeriods, compareValues, type Alignment } from './comparison';
import type { DailySnapshotStore } from './dailySnapshots';
import { healthView } from './health';
import { netWorthDailySeries, pointValues } from './history';
import { createMemoCache, memoOn } from './memo';
import type { AnalyticsPeriod } from './periods';
import { overspentLines, planFor } from './planning';
import { fundStatus } from './selectors';
import type { CurrencyCode, FinanceState, IncomeExpenseTransaction } from './types';
import { wealthView } from './wealth';

// Deterministic insights (Phase 5b). Pure functions over the existing selectors: each rule reads the same numbers as the
// card it cites (so they reconcile), fires only past a documented minimum, and returns STRUCTURED numbers (the copy is
// components/analytics/insightsUi.ts). Never an action, a transfer or a reallocation: at most a screen to open.
// Thresholds are triggers only; the copy never presents them as rules.

type State = FinanceState;
const EPSILON = 0.005;

// --- Thresholds (all documented in the report and in TECHNICAL) ---------------------------------------------------------

// Spending trend: the period's spending moved this much (either way) against the previous period, and both sides have
// at least this many tracked days measured.
export const SPENDING_TREND_PCT = 0.1;
export const MIN_TRACKED_DAYS = 7;
// Category increase (the old rule, unchanged): +20 % or more, and the increase is at least 5 % of the period's spending.
export const CATEGORY_INCREASE_PCT = 0.2;
export const CATEGORY_INCREASE_SHARE = 0.05;
// Savings change (the old rule, unchanged): the period's rate is 5 points or more from your own average (≥ 2 months with
// income since tracking started).
export const SAVINGS_GAP = 0.05;
export const SAVINGS_MIN_MONTHS = 2;
// Liquidity drop: total liquid money (reserved + free = what is in the accounts) fell 20 % or more between two RECORDED
// ends (the period's and the previous one's). Not free money: reserving for a goal moves free → reserved with no spending.
export const LIQUIDITY_DROP_PCT = 0.2;
// Emergency coverage: an emergency fund exists and holds less than this many months of average essentials (the Next
// Best Action's own rule).
export const EMERGENCY_MIN_MONTHS = 1;
// Recurring change: a recurring expense's latest amount differs from its previous one by 10 % or more.
export const RECURRING_CHANGE_PCT = 0.1;
// One-time spending (the old rule, unchanged): 10 % or more of the period's spending.
export const ONE_TIME_SHARE = 0.1;
// Net worth milestones (reporting currency), crossed upward between the first recorded day of the period and today.
export const MILESTONES = [10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_500_000, 5_000_000, 10_000_000];
// How many insights the Overview shows.
export const OVERVIEW_INSIGHTS = 3;

export type InsightId =
  | 'cashflow_warning'
  | 'budget_overrun'
  | 'liquidity_drop'
  | 'goal_delay'
  | 'emergency_coverage'
  | 'spending_trend'
  | 'category_increase'
  | 'savings_change'
  | 'recurring_change'
  | 'asset_concentration'
  | 'one_time'
  | 'net_worth_milestone';

// The fixed order of the rules = the ranking (ties inside a rule: the larger amount first).
export const RULE_ORDER: InsightId[] = [
  'cashflow_warning',
  'budget_overrun',
  'liquidity_drop',
  'goal_delay',
  'emergency_coverage',
  'spending_trend',
  'category_increase',
  'savings_change',
  'recurring_change',
  'asset_concentration',
  'one_time',
  'net_worth_milestone',
];

export type InsightTarget =
  | { type: 'drill'; from: string; to: string; categoryIds?: string[]; oneTimeOnly?: boolean; recurringRuleId?: string }
  | { type: 'fund'; fundId: string }
  | { type: 'plan' }
  | { type: 'section'; section: 'overview' | 'spending' | 'wealth' | 'goals' | 'health' }
  | { type: 'recurring' };

export interface InsightItem {
  id: InsightId;
  // Unique (one rule can fire for several funds / rules).
  key: string;
  // What it is about: a date range (a period, a month, or two dates).
  range: { from: string; to: string };
  // The exact numbers behind it (amounts in `currency` unless the key says native).
  numbers: Record<string, number | string | null>;
  currency: CurrencyCode;
  tone: 'attention' | 'neutral';
  target: InsightTarget;
  // For ranking inside the rule.
  weight: number;
}

export interface InsightsInput {
  period: AnalyticsPeriod;
  alignment: Alignment;
  currency: CurrencyCode;
  now: Date;
  dailyStore: DailySnapshotStore | null;
}

const cache = createMemoCache<InsightItem[]>();
const EMPTY_REF = {};

export function insightsFor(state: State, input: InsightsInput): InsightItem[] {
  return memoOn(
    cache,
    [state.transactions, state.reservationMovements, state.unresolvedMovements, state.funds, state.accounts, state.holdings, state.liabilities, state.monthlyPlans, state.categories, state.recurringRules, state.rateSnapshots, state.netWorthSnapshots, state.settings, input.dailyStore ?? EMPTY_REF],
    JSON.stringify([input.period, input.alignment, input.currency, toDateKey(input.now)]),
    () => rank(compute(state, input))
  );
}

export function rank(items: InsightItem[]): InsightItem[] {
  return [...items].sort((a, b) => RULE_ORDER.indexOf(a.id) - RULE_ORDER.indexOf(b.id) || b.weight - a.weight || (a.key < b.key ? -1 : 1));
}

function compute(state: State, input: InsightsInput): InsightItem[] {
  const { period, alignment, currency, now, dailyStore } = input;
  const today = toDateKey(now);
  const out: InsightItem[] = [];
  const comparison = comparePeriods(state, { current: period, alignment, currency, includeOneTime: true });
  const cur = comparison.current;
  const prev = comparison.previous;
  const measured = cur.measured;
  const item = (i: Omit<InsightItem, 'currency' | 'weight'> & { weight?: number; currency?: CurrencyCode }) => out.push({ currency, weight: 0, ...i });

  // 1. Cash-flow warning: the latest complete month of «التدفق الشهري»'s 6-month window spent more than it brought in.
  {
    const chart = cashflowChart(state, period, { currency, unit: 'month', minMonths: 6, followPeriod: false });
    const complete = chart.buckets.filter((b) => !b.inProgress && !b.partial);
    const last = complete[complete.length - 1];
    if (last && last.net < -EPSILON) {
      item({
        id: 'cashflow_warning',
        key: `cashflow_warning-${last.key}`,
        range: { from: last.from, to: last.to },
        numbers: { month: last.key, income: last.income, expense: last.expense, net: last.net, deficitMonths: chart.negative, completeMonths: chart.completeCount },
        tone: 'attention',
        target: { type: 'section', section: 'overview' },
        weight: -last.net,
      });
    }
  }

  // 2. Budget overrun: this month's plan lines over their limit (planProgress / overspentLines, the plan screen's).
  {
    const month = today.slice(0, 7);
    const plan = planFor(state, month);
    const over = overspentLines(state, month);
    if (plan && over.length > 0) {
      const top = [...over].sort((a, b) => a.remaining - b.remaining)[0];
      item({
        id: 'budget_overrun',
        key: `budget_overrun-${month}`,
        range: { from: `${month}-01`, to: today },
        numbers: { lines: over.length, over: sumIn(over.map((l) => -l.remaining), plan.currency), topCategoryId: top.categoryId, topLimit: top.limit, topSpent: top.spent, topOver: -top.remaining },
        tone: 'attention',
        target: { type: 'plan' },
        weight: -top.remaining,
        currency: plan.currency,
      });
    }
  }

  // 3. Liquidity drop: liquid money at the two recorded ends (the Overview's «السيولة», reserved + free exactly).
  if (measured && prev?.measured) {
    const end = measured.to > today ? today : measured.to;
    const a = pointValues(state, dailyStore, prev.measured.to, currency, now).metrics.liquid;
    const b = pointValues(state, dailyStore, end, currency, now).metrics.liquid;
    if (a.quality === 'recorded' && b.quality === 'recorded' && a.value !== null && b.value !== null && a.value > EPSILON) {
      const change = compareValues(a, b, { kind: 'amount', goodWhen: 'none', currency });
      if (change.delta !== null && (b.value - a.value) / a.value <= -LIQUIDITY_DROP_PCT + 1e-12) {
        item({
          id: 'liquidity_drop',
          key: 'liquidity_drop',
          range: { from: prev.measured.to, to: end },
          numbers: { previous: a.value, current: b.value, delta: change.delta, pct: (b.value - a.value) / a.value },
          tone: 'attention',
          target: { type: 'section', section: 'wealth' },
          weight: -change.delta,
        });
      }
    }
  }

  // 4. Goal delay: an active fund projected to finish after its date at the recent pace, or behind this month (the old
  // «الصناديق» rule).
  for (const f of fundsProjection(state, now)) {
    const behind = fundStatus(state, f.fundId, now) === 'behind';
    if (!f.lateVsDue && !behind) continue;
    item({
      id: 'goal_delay',
      key: `goal_delay-${f.fundId}`,
      range: { from: today, to: f.dueDate ?? today },
      numbers: { fundId: f.fundId, name: f.name, reason: f.lateVsDue ? 'late' : 'behind', projectedDate: f.projectedDate, dueDate: f.dueDate, pace: roundIn(f.pace, f.currency), target: f.target },
      tone: 'attention',
      target: { type: 'fund', fundId: f.fundId },
      weight: f.lateVsDue && f.projectedDate && f.dueDate ? daysBetween(f.dueDate, f.projectedDate) : 0,
      currency: f.currency,
    });
  }

  // 5. Emergency coverage (the health indicator's own figures).
  const health = healthView(state, input);
  {
    const em = health.indicators.find((i) => i.id === 'emergencyCoverage')!;
    if (!em.hidden && em.value.value !== null && em.value.value < EMERGENCY_MIN_MONTHS) {
      item({
        id: 'emergency_coverage',
        key: 'emergency_coverage',
        range: { from: today, to: today },
        numbers: { months: em.value.value, saved: em.inputs.saved, averageEssentials: em.inputs.averageEssentials, observedMonths: em.inputs.months },
        tone: 'attention',
        target: { type: 'section', section: 'health' },
      });
    }
  }

  // 6. Spending trend: the period's spending against the previous one (the Overview's spending card and its change).
  // Both sides measured over at least MIN_TRACKED_DAYS, fully tracked, and comparable (an in-progress period against a
  // whole previous one is not: design L12). 'aligned_elapsed' is fine: it is how they are made comparable.
  const blocking = ['current_in_progress', 'previous_partly_untracked', 'current_partly_untracked', 'previous_untracked', 'no_previous'];
  const enoughDays =
    cur.coverage.elapsedDays >= MIN_TRACKED_DAYS && !!prev && prev.coverage.elapsedDays >= MIN_TRACKED_DAYS && !comparison.notes.some((n) => blocking.includes(n));
  if (measured && prev?.measured && enoughDays) {
    const change = comparison.metrics.expense;
    if (change.pct !== null && Math.abs(change.pct) >= SPENDING_TREND_PCT - 1e-12) {
      item({
        id: 'spending_trend',
        key: 'spending_trend',
        range: measured,
        numbers: { previous: change.previous.value, current: change.current.value, delta: change.delta, pct: change.pct, aligned: comparison.alignment === 'elapsed' ? 'yes' : 'no', previousFrom: prev.measured.from, previousTo: prev.measured.to },
        tone: change.pct > 0 ? 'attention' : 'neutral',
        target: { type: 'section', section: 'spending' },
        weight: Math.abs(change.delta ?? 0),
      });
    }
  }

  // 7. The category that grew the most (the old rule's thresholds, on the same comparison the «الإنفاق» list uses).
  if (measured && prev?.measured && enoughDays) {
    const total = cur.metrics.expense.value ?? 0;
    const grown = comparison.categories
      .filter((c) => c.change.previous.value !== null && c.change.previous.value > EPSILON && c.change.pct !== null && c.change.pct >= CATEGORY_INCREASE_PCT - 1e-12)
      .filter((c) => (c.change.delta ?? 0) >= total * CATEGORY_INCREASE_SHARE - 1e-9)
      .sort((a, b) => (b.change.delta ?? 0) - (a.change.delta ?? 0))[0];
    if (grown) {
      item({
        id: 'category_increase',
        key: `category_increase-${grown.categoryId}`,
        range: measured,
        numbers: { categoryId: grown.categoryId, previous: grown.change.previous.value, current: grown.change.current.value, delta: grown.change.delta, pct: grown.change.pct, total },
        tone: 'attention',
        target: { type: 'drill', from: measured.from, to: measured.to, categoryIds: [grown.categoryId] },
        weight: grown.change.delta ?? 0,
      });
    }
  }

  // 8. Savings change: the period's rate against your own average since tracking started (the old rule).
  if (measured) {
    const rate = cur.metrics.savingsRate.value;
    const history = monthlyTrend(state, { period: resolvePeriod(state, 'sinceStart', now), currency, includeOneTime: true });
    if (rate !== null && history.averageSavingsRate !== null && history.monthsWithIncome >= SAVINGS_MIN_MONTHS) {
      const gap = rate - history.averageSavingsRate;
      if (Math.abs(gap) >= SAVINGS_GAP - 1e-12) {
        item({
          id: 'savings_change',
          key: 'savings_change',
          range: measured,
          numbers: { rate, average: history.averageSavingsRate, gap, months: history.monthsWithIncome },
          tone: gap < 0 ? 'attention' : 'neutral',
          target: { type: 'section', section: 'overview' },
          weight: Math.abs(gap),
        });
      }
    }
  }

  // 9. Recurring change: a recurring expense whose latest amount (inside the period) differs from the previous one.
  if (measured) {
    const byRule = new Map<string, IncomeExpenseTransaction[]>();
    for (const t of state.transactions) {
      if (t.type !== 'expense' || !t.recurringRuleId || t.date < state.settings.trackingStartDate || t.date > today) continue;
      byRule.set(t.recurringRuleId, [...(byRule.get(t.recurringRuleId) ?? []), t]);
    }
    for (const [ruleId, list] of byRule) {
      const sorted = [...list].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt < b.createdAt ? -1 : 1));
      const latest = sorted[sorted.length - 1];
      const before = sorted[sorted.length - 2];
      if (!before || latest.date < measured.from || latest.date > measured.to || latest.currency !== before.currency || before.amount <= EPSILON) continue;
      const pct = (latest.amount - before.amount) / before.amount;
      if (Math.abs(pct) < RECURRING_CHANGE_PCT - 1e-12) continue;
      item({
        id: 'recurring_change',
        key: `recurring_change-${ruleId}`,
        range: { from: before.date, to: latest.date },
        numbers: { ruleId, categoryId: latest.categoryId, previous: before.amount, previousDate: before.date, latest: latest.amount, latestDate: latest.date, delta: roundIn(latest.amount - before.amount, latest.currency), pct },
        tone: pct > 0 ? 'attention' : 'neutral',
        target: { type: 'recurring' },
        weight: Math.abs(pct),
        currency: latest.currency,
      });
    }
  }

  // 10. Asset concentration: «الثروة»'s own note (one class or account ≥ 50 % of everything owned, two items at least).
  {
    const wealth = wealthView(state, { period, currency, now, dailyStore });
    const note = wealth.concentration[0];
    if (note) {
      item({
        id: 'asset_concentration',
        key: `asset_concentration-${note.kind}-${note.id}`,
        range: { from: today, to: today },
        numbers: { kind: note.kind, id: note.id, tenths: note.tenths, grossAssets: wealth.composition.grossAssets },
        tone: 'neutral',
        target: { type: 'section', section: 'wealth' },
        weight: note.tenths,
      });
    }
  }

  // 11. One-time spending (the old rule).
  if (measured) {
    const total = cur.metrics.expense.value ?? 0;
    const oneTime = oneTimeSpend(state, { period: { kind: 'custom', ...measured }, currency, includeOneTime: true });
    if (oneTime > EPSILON && total > EPSILON && oneTime / total >= ONE_TIME_SHARE - 1e-12) {
      item({
        id: 'one_time',
        key: 'one_time',
        range: measured,
        numbers: { oneTime, total, share: oneTime / total },
        tone: 'neutral',
        target: { type: 'drill', from: measured.from, to: measured.to, oneTimeOnly: true },
        weight: oneTime,
      });
    }
  }

  // 12. Net worth milestone: crossed upward between the first recorded day of the period (before today) and today (the
  // hero chart's own points).
  if (measured) {
    const series = netWorthDailySeries(state, dailyStore, { from: period.from, to: today }, currency, now);
    const first = series.find((p) => p.value !== null && p.date < today && p.source === 'daily');
    const last = series[series.length - 1];
    if (first && last && last.date === today && last.value !== null && first.value !== null) {
      const crossed = MILESTONES.filter((m) => first.value! < m && last.value! >= m);
      const milestone = crossed[crossed.length - 1];
      if (milestone !== undefined) {
        item({
          id: 'net_worth_milestone',
          key: `net_worth_milestone-${milestone}`,
          range: { from: first.date, to: today },
          numbers: { milestone, from: first.value, fromDate: first.date, current: last.value },
          tone: 'neutral',
          target: { type: 'section', section: 'overview' },
          weight: milestone,
        });
      }
    }
  }

  return out;
}

