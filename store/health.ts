import { convertCurrency } from '@/utils/currency';
import { monthOf, shiftMonth, toDateKey } from '@/utils/dates';
import { roundIn, sumIn } from '@/utils/money';
import { fundsProjection, monthEnd, monthStart, periodTotals, runway } from './analytics';
import { cashflowChart } from './cashflowCharts';
import { comparePeriods, compareValues, unavailable, type Alignment, type Change, type MetricValue, type PeriodComparison } from './comparison';
import type { DailySnapshotStore } from './dailySnapshots';
import { pointValues } from './history';
import { createMemoCache, memoOn } from './memo';
import { measuredTo, type AnalyticsPeriod } from './periods';
import { planProgress } from './planning';
import { fundCurrent, fundsByPriority } from './selectors';
import type { CurrencyCode, FinanceState } from './types';

// Financial health indicators (Phase 5b). NO composite score: each indicator stands alone, with its inputs, and is
// shown only when the data supports it. Every change is neutral (goodWhen 'none'): the screen states, never judges.
// Composition only, on the existing selectors: comparePeriods (savings rate, D4 line, essentials), pointValues (free
// money, the Overview's), cashflowChart (surplus / deficit months, «التدفق الشهري»'s), planProgress (the plan's lines),
// runway (average essentials, the emergency target's basis), fundsProjection (on track). Pure and memoized.

type State = FinanceState;
const EPSILON = 0.005;

export type IndicatorId = 'savingsRate' | 'liquidityCoverage' | 'emergencyCoverage' | 'essentialCoverage' | 'budgetAdherence' | 'cashflowConsistency' | 'goalProgress';
// How the value reads: a ratio (0.31 = 31%), months, a multiple (×), or a share of a count (3 of 4).
export type IndicatorUnit = 'ratio' | 'months' | 'times';

export type HiddenReason = 'no_emergency_fund' | 'no_plans' | 'no_goals_with_date';

export interface Indicator {
  id: IndicatorId;
  unit: IndicatorUnit;
  // Not shown at all, and why (the data can't support it).
  hidden: HiddenReason | null;
  value: MetricValue;
  // From the previous period (or its end) to this one; neutral tone always.
  change: Change;
  // The data the value was computed from (amounts in the reporting currency, counts, months), for «إزاي اتحسب».
  inputs: Record<string, number | string | null>;
  // A second line when the indicator has one (the savings rate without fund spending, D4).
  second: MetricValue | null;
}

export interface HealthInput {
  period: AnalyticsPeriod;
  alignment: Alignment;
  currency: CurrencyCode;
  now: Date;
  dailyStore: DailySnapshotStore | null;
}

export interface HealthView {
  comparison: PeriodComparison;
  // The measured end of the period and of the previous one.
  endDate: string;
  previousEndDate: string | null;
  indicators: Indicator[];
}

// Complete months for averages: the last LOOKBACK calendar months that ended on or before `end`, ended before `today`,
// and were tracked from their first day.
export const LOOKBACK_MONTHS = 3;

export function completeMonthsBefore(state: Pick<State, 'settings'>, end: string, today: string, count = LOOKBACK_MONTHS): string[] {
  const out: string[] = [];
  const endMonth = monthOf(end);
  // The month `end` falls in counts only if `end` is its last day and that day is over.
  let m = end === monthEnd(endMonth) && end < today ? endMonth : shiftMonth(endMonth, -1);
  for (let i = 0; i < 120 && out.length < count; i++, m = shiftMonth(m, -1)) {
    if (monthStart(m) < state.settings.trackingStartDate) break;
    if (monthEnd(m) < today) out.push(m);
  }
  return out.reverse();
}

// Average monthly spending over complete months (one-time expenses left out, as the runway and the emergency target do),
// as recorded; null without a complete month.
export function averageMonthlySpending(state: State, months: string[], currency: CurrencyCode): number | null {
  if (months.length === 0) return null;
  const totals = months.map((m) => periodTotals(state, { period: { kind: 'custom', from: monthStart(m), to: monthEnd(m) }, currency, includeOneTime: false }).expense);
  return roundIn(sumIn(totals, currency) / months.length, currency);
}

const NEUTRAL = (kind: 'amount' | 'ratio') => ({ kind, goodWhen: 'none' as const });
const val = (value: number | null, reason: Parameters<typeof unavailable>[0] = 'no_days'): MetricValue =>
  value === null || !Number.isFinite(value) ? unavailable(reason) : { value, quality: 'recorded' };

const cache = createMemoCache<HealthView>();
const EMPTY_REF = {};

export function healthView(state: State, input: HealthInput): HealthView {
  return memoOn(
    cache,
    [state.transactions, state.reservationMovements, state.unresolvedMovements, state.funds, state.accounts, state.holdings, state.liabilities, state.monthlyPlans, state.categories, state.rateSnapshots, state.settings, input.dailyStore ?? EMPTY_REF],
    JSON.stringify([input.period, input.alignment, input.currency, toDateKey(input.now)]),
    () => compute(state, input)
  );
}

function compute(state: State, input: HealthInput): HealthView {
  const { period, alignment, currency, now, dailyStore } = input;
  const today = toDateKey(now);
  const comparison = comparePeriods(state, { current: period, alignment, currency, includeOneTime: true });
  const cur = comparison.current;
  const prev = comparison.previous;
  const endDate = cur.measured?.to ?? (measuredTo(period) > today ? today : measuredTo(period));
  const previousEndDate = prev?.measured?.to ?? null;
  const indicators: Indicator[] = [];

  // 1. Savings rate (+ D4).
  {
    const c = cur.metrics.savingsRate;
    const p = prev ? prev.metrics.savingsRate : unavailable('no_previous');
    const fromFunds = cur.metrics.expenseFromFunds.value ?? 0;
    indicators.push({
      id: 'savingsRate',
      unit: 'ratio',
      hidden: null,
      value: c,
      change: compareValues(p, c, NEUTRAL('ratio')),
      inputs: { income: cur.metrics.income.value, expense: cur.metrics.expense.value, net: cur.metrics.net.value, fromFunds: cur.metrics.expenseFromFunds.value },
      second: fromFunds > EPSILON ? cur.metrics.savingsRateExFundSpending : null,
    });
  }

  // 2. Liquidity coverage: free money at the end ÷ average monthly spending of the complete months before it.
  const liquidityAt = (date: string | null) => {
    if (!date) return { value: unavailable('no_previous'), free: null as number | null, average: null as number | null, months: [] as string[] };
    const free = pointValues(state, dailyStore, date > today ? today : date, currency, now).metrics.freeMoney;
    const months = completeMonthsBefore(state, date > today ? today : date, today);
    const average = averageMonthlySpending(state, months, currency);
    if (free.value === null) return { value: free, free: null, average, months };
    if (average === null || average <= EPSILON) return { value: unavailable('no_days'), free: free.value, average, months };
    return { value: val(free.value / average), free: free.value, average, months };
  };
  {
    const c = liquidityAt(endDate);
    const p = liquidityAt(previousEndDate);
    indicators.push({
      id: 'liquidityCoverage',
      unit: 'months',
      hidden: null,
      value: c.value,
      change: compareValues(p.value, c.value, NEUTRAL('amount')),
      inputs: { freeMoney: c.free, averageSpending: c.average, months: c.months.length, from: c.months[0] ?? null, to: c.months[c.months.length - 1] ?? null, date: endDate },
      second: null,
    });
  }

  // 3. Emergency fund coverage: the active emergency funds (type 'emergency') ÷ average monthly essentials (the
  // runway's: the last 3 completed months with essentials, one-time left out). Today only: the funds' past values are
  // not recorded in a comparable form, so there is no change.
  {
    const emergency = fundsByPriority(state).filter((f) => f.type === 'emergency');
    const r = runway(state, currency, now);
    const saved = sumIn(emergency.map((f) => roundIn(convertCurrency(fundCurrent(state, f.id), f.currency, currency, state.settings.rates), currency)), currency);
    const value = emergency.length === 0 ? unavailable('no_days') : r.monthsObserved === 0 || r.avgEssentials <= EPSILON ? unavailable('no_days') : val(saved / r.avgEssentials);
    indicators.push({
      id: 'emergencyCoverage',
      unit: 'months',
      hidden: emergency.length === 0 ? 'no_emergency_fund' : null,
      value,
      change: compareValues(unavailable('not_recorded'), value, NEUTRAL('amount')),
      inputs: { saved: emergency.length ? saved : null, averageEssentials: r.monthsObserved ? roundIn(r.avgEssentials, currency) : null, months: r.monthsObserved, funds: emergency.length },
      second: null,
    });
  }

  // 4. Essential expense coverage: income ÷ essential spending in the period (essentials = the categories' bucket, «حسب
  // تصنيف الفئات»). How many times the income covers the essentials.
  const essentialsOf = (side: typeof cur | null) =>
    side?.categories ? sumIn([...side.categories.values()].filter((c) => c.bucket === 'essentials').map((c) => c.amount), currency) : null;
  const coverageOf = (side: typeof cur | null): MetricValue => {
    if (!side) return unavailable('no_previous');
    const income = side.metrics.income.value;
    const essentials = essentialsOf(side);
    if (income === null || essentials === null) return unavailable(side.metrics.income.reason ?? 'before_tracking');
    if (income <= EPSILON) return unavailable('no_income');
    if (essentials <= EPSILON) return unavailable('no_days');
    return val(income / essentials);
  };
  {
    const c = coverageOf(cur);
    indicators.push({
      id: 'essentialCoverage',
      unit: 'times',
      hidden: null,
      value: c,
      change: compareValues(coverageOf(prev), c, NEUTRAL('amount')),
      inputs: { income: cur.metrics.income.value, essentials: essentialsOf(cur) },
      second: null,
    });
  }

  // 5. Budget adherence: of the plan lines of the months in the period that have a plan, the share kept within their
  // limit (the running month: so far). Plan currency per month, counts only.
  const adherence = (measured: { from: string; to: string } | null) => {
    if (!measured) return { value: unavailable('no_previous'), kept: 0, lines: 0, months: 0 };
    let kept = 0;
    let lines = 0;
    let months = 0;
    for (let m = monthOf(measured.from); m <= monthOf(measured.to); m = shiftMonth(m, 1)) {
      const progress = planProgress(state, m);
      if (!progress || progress.lines.length === 0) continue;
      months += 1;
      lines += progress.lines.length;
      kept += progress.lines.filter((l) => l.remaining >= -EPSILON).length;
    }
    return { value: lines > 0 ? val(kept / lines) : unavailable('no_days'), kept, lines, months };
  };
  {
    const c = adherence(cur.measured);
    const p = adherence(prev?.measured ?? null);
    indicators.push({
      id: 'budgetAdherence',
      unit: 'ratio',
      hidden: c.lines === 0 ? 'no_plans' : null,
      value: c.value,
      change: compareValues(p.value, c.value, NEUTRAL('ratio')),
      inputs: { kept: c.kept, lines: c.lines, months: c.months },
      second: null,
    });
  }

  // 6. Cash-flow consistency: surplus vs deficit among the complete months of the last 6 up to the period's end (the
  // window of the Overview's flow sparklines; «التدفق الشهري»'s rule for complete).
  const consistency = (p: AnalyticsPeriod | null) => {
    if (!p) return { value: unavailable('no_previous'), positive: 0, negative: 0, complete: 0 };
    const chart = cashflowChart(state, p, { currency, unit: 'month', minMonths: 6, followPeriod: false });
    return { value: chart.completeCount > 0 ? val(chart.positive) : unavailable('no_days'), positive: chart.positive, negative: chart.negative, complete: chart.completeCount };
  };
  {
    const c = consistency(period);
    const p = consistency(prev?.period ?? null);
    indicators.push({
      id: 'cashflowConsistency',
      unit: 'times',
      hidden: null,
      value: c.value,
      change: compareValues(p.value, c.value, NEUTRAL('amount')),
      inputs: { surplus: c.positive, deficit: c.negative, complete: c.complete },
      second: null,
    });
  }

  // 7. Goal progress: of the active goals with a target date, the share on track (reached, or projected on or before the
  // date at the recent pace: fundsProjection). Today only (past statuses are not recorded).
  {
    const goals = fundsProjection(state, now).filter((f) => f.type === 'goal' && f.dueDate);
    const onTrack = goals.filter((f) => f.status === 'completed' || (f.status === 'projected' && !f.lateVsDue)).length;
    const value = goals.length > 0 ? val(onTrack / goals.length) : unavailable('no_days');
    indicators.push({
      id: 'goalProgress',
      unit: 'ratio',
      hidden: goals.length === 0 ? 'no_goals_with_date' : null,
      value,
      change: compareValues(unavailable('not_recorded'), value, NEUTRAL('ratio')),
      inputs: { onTrack, goals: goals.length },
      second: null,
    });
  }

  return { comparison, endDate, previousEndDate, indicators };
}
