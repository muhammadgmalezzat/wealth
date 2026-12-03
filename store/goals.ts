import { convertCurrency } from '@/utils/currency';
import { monthOf, shiftMonth, toDateKey } from '@/utils/dates';
import { roundIn, sumIn } from '@/utils/money';
import { convert } from '@/utils/rates';
import { fundsProjection, monthEnd, monthStart, type FundProjection } from './analytics';
import type { MetricValue } from './comparison';
import type { DailySnapshotStore } from './dailySnapshots';
import { pointValues, positionAt } from './history';
import { createMemoCache, memoOn } from './memo';
import { measuredTo, type AnalyticsPeriod } from './periods';
import {
  achievedFunds,
  fundDueDate,
  fundMovementRows,
  fundProgressAmount,
  fundRequiredMonthly,
  fundSpent,
  fundsByPriority,
  isContribution,
  movementAmountIn,
  type FundMovementRow,
} from './selectors';
import type { CurrencyCode, FinanceState, Fund } from './types';

// «الأهداف» (Phase 5a): reserved and free money, every active fund's card, the period's fund movements kept as three
// separate things (contributions · spending «من صندوق» · released), the monthly contribution trend, and the achieved /
// archived funds. Composition only: the cards are fundsProjection (the old «الصناديق» section, numbers unchanged); the
// reserved money is the Overview's (valuePosition of today's position), split per fund item by item so the parts add up
// to it exactly; contributions use isContribution (the Overview's «fundContributions»); spending uses the 'spend'
// movements linked to their expense, dated by the EXPENSE (as «من صندوق» on «الإنفاق»). Pure and memoized. No UI strings.

type State = FinanceState;
const EPSILON = 0.005;

export interface NativeAmount {
  currency: CurrencyCode;
  amount: number;
}

// What a fund holds now: account-backed reservations per currency (native), legacy unresolved reservations per currency
// (native, never assigned to an account), and their value in the reporting currency (each item rounded first, INV-7).
export interface FundHolding {
  reserved: NativeAmount[];
  unresolved: NativeAmount[];
  value: number;
}

// One period's fund movements, kept apart. Positive amounts.
export interface FundFlows {
  // 'reserve' and positive 'adjust' (money put in). Never an expense.
  contributions: number;
  // «من صندوق»: 'spend' movements, dated by their expense's date (at its rates); spends whose expense is gone by the
  // movement's own date.
  spending: number;
  // Money taken back: 'release' + 'cover' + negative 'adjust'; `cover` is the part that covered spending.
  released: number;
  cover: number;
}

export type EstimateKind = 'completed' | 'projected' | 'no_saving' | 'not_saving';

export interface GoalCard {
  fund: Fund;
  // The old «الصناديق» card's numbers, unchanged (current, target, pct, cashByCurrency, linkedValue, pace, projectedDate…).
  projection: FundProjection;
  // Fund currency: what counts toward the target (fundProgressAmount) and what is still missing.
  progressAmount: number;
  remaining: number;
  // The same in the reporting currency at today's rates (null when the fund is in it already).
  reporting: { target: number; progressAmount: number; remaining: number; requiredMonthly: number | null } | null;
  holding: FundHolding;
  // Only with a target date (deadline, or the next due date of a sinking fund); fund currency per month.
  dueDate: string | null;
  requiredMonthly: number | null;
  // Why there is, or isn't, an estimated date. 'projected' with paceMonths 0: the pace is the running month's only.
  estimate: { kind: EstimateKind; date: string | null; paceMonths: number };
  // This period, in the fund's currency and in the reporting currency.
  period: { native: FundFlows; reporting: FundFlows } | null;
}

export interface ClosedFund {
  fund: Fund;
  // Achieved (current status, never a lifecycle history) or archived.
  status: 'achieved' | 'archived';
  // The date part of achievedAt (local); null for an archived fund (archiving has no date).
  achievedOn: string | null;
  holding: FundHolding;
  // Fund currency. Contributions only up to the day it was achieved: an achieved goal shows no new contributions.
  contributed: number;
  spent: number;
}

export interface TrendMonth {
  month: string;
  from: string;
  to: string;
  // Contributions that month (null before the fund existed or before tracking: not drawn, never a zero).
  value: number | null;
  inProgress: boolean;
}

export interface ContributionTrend {
  // 'all' (reporting currency) or a fund id (its currency).
  scope: string;
  currency: CurrencyCode;
  months: TrendMonth[];
  // The fund's required monthly contribution from now on (a CURRENT figure, drawn as a reference line); null without a
  // target date, for 'all', and once nothing is missing.
  required: number | null;
}

export interface GoalsView {
  asOf: string;
  summary: {
    // The Overview's figures today: liquid = reserved + free exactly (free = liquid − reserved).
    liquid: number | null;
    reserved: number | null;
    free: number | null;
    // reserved = accountBacked + unresolved (each the sum of its items).
    accountBacked: number;
    unresolved: { value: number; native: NativeAmount[] } | null;
    activeGoals: number;
    activeOtherFunds: number;
    // Achieved NOW (the current achievedAt); not "achieved in the period".
    achievedGoals: number;
    archived: number;
    // Reserved at the period's last day when the period ended before today: a daily snapshot or unavailable (never
    // reconstructed from the movements, which are dated by the day they were made).
    atPeriodEnd: { date: string; reserved: MetricValue } | null;
  };
  // The measured range of the period (null when it ends before tracking).
  measured: { from: string; to: string } | null;
  // All funds together, reporting currency (achieved goals included up to the day they were achieved).
  periodTotals: FundFlows | null;
  // Whether some spending in the period could only be dated by its movement (its expense is gone).
  danglingSpends: boolean;
  cards: GoalCard[];
  closed: ClosedFund[];
  trends: ContributionTrend[];
}

export interface GoalsInput {
  period: AnalyticsPeriod;
  currency: CurrencyCode;
  now: Date;
  dailyStore: DailySnapshotStore | null;
}

const cache = createMemoCache<GoalsView>();
const EMPTY_REF = {};

export function goalsView(state: State, input: GoalsInput): GoalsView {
  const today = toDateKey(input.now);
  return memoOn(
    cache,
    [
      state.funds,
      state.reservationMovements,
      state.unresolvedMovements,
      state.transactions,
      state.accounts,
      state.holdings,
      state.liabilities,
      state.rateSnapshots,
      state.settings,
      input.dailyStore ?? EMPTY_REF,
    ],
    JSON.stringify([input.period, input.currency, today]),
    () => compute(state, input)
  );
}

const MIN_TREND_MONTHS = 6;

function compute(state: State, input: GoalsInput): GoalsView {
  const { period, currency, now, dailyStore } = input;
  const today = toDateKey(now);
  const rates = state.settings.rates;

  // --- Reserved now, item by item (the same items and rounding as the Overview's reserved) ---------------------------
  const live = pointValues(state, dailyStore, today, currency, now).metrics;
  const position = positionAt(state, dailyStore, today, now).position;
  const currencyOf = new Map(state.accounts.map((a) => [a.id, a.currency]));
  const value = (amount: number, from: CurrencyCode) => roundIn(convert(amount, from, currency, rates), currency);
  type Items = { reserved: Map<CurrencyCode, number[]>; unresolved: Map<CurrencyCode, number[]>; values: number[]; unresolvedValues: number[] };
  const byFund = new Map<string, Items>();
  const itemsOf = (fundId: string) => {
    if (!byFund.has(fundId)) byFund.set(fundId, { reserved: new Map(), unresolved: new Map(), values: [], unresolvedValues: [] });
    return byFund.get(fundId)!;
  };
  const push = (map: Map<CurrencyCode, number[]>, c: CurrencyCode, amount: number) => map.set(c, [...(map.get(c) ?? []), amount]);
  for (const r of position?.reservations ?? []) {
    const c = currencyOf.get(r.accountId);
    if (!c) continue;
    const it = itemsOf(r.fundId);
    push(it.reserved, c, r.amount);
    it.values.push(value(r.amount, c));
  }
  for (const u of position?.unresolved ?? []) {
    const it = itemsOf(u.fundId);
    push(it.unresolved, u.currency, u.amount);
    it.unresolvedValues.push(value(u.amount, u.currency));
  }
  const natives = (map: Map<CurrencyCode, number[]>): NativeAmount[] =>
    [...map.entries()].map(([c, xs]) => ({ currency: c, amount: sumIn(xs, c) })).filter((n) => Math.abs(n.amount) >= EPSILON);
  const holdingOf = (fundId: string): FundHolding => {
    const it = byFund.get(fundId);
    if (!it) return { reserved: [], unresolved: [], value: 0 };
    return { reserved: natives(it.reserved), unresolved: natives(it.unresolved), value: sumIn([...it.values, ...it.unresolvedValues], currency) };
  };
  const allItems = [...byFund.values()];
  const accountBacked = sumIn(allItems.flatMap((i) => i.values), currency);
  const unresolvedValue = sumIn(allItems.flatMap((i) => i.unresolvedValues), currency);
  const unresolvedNative = new Map<CurrencyCode, number[]>();
  for (const i of allItems) for (const [c, xs] of i.unresolved) push(unresolvedNative, c, sumIn(xs, c));

  // --- The period -------------------------------------------------------------------------------------------------------
  const measured = period.notes.includes('before_tracking') ? null : { from: period.from, to: measuredTo(period) };
  const rows = fundMovementRows(state);
  const txById = new Map(state.transactions.map((t) => [t.id, t]));
  const achievedOn = (fund: Fund | undefined) => (fund?.achievedAt ? toDateKey(new Date(fund.achievedAt)) : null);
  const fundById = new Map(state.funds.map((f) => [f.id, f]));
  // A movement's economic date (spends: their expense's), and the rates it is valued at.
  const sourceOf = new Map(state.reservationMovements.filter((m) => m.kind === 'spend' && m.sourceTransactionId).map((m) => [m.id, m.sourceTransactionId!]));
  const datedOf = (m: FundMovementRow): { date: string; rateSnapshotId: string; dangling: boolean } => {
    if (m.kind !== 'spend') return { date: m.date, rateSnapshotId: m.rateSnapshotId, dangling: false };
    const source = sourceOf.get(m.id);
    const tx = source ? txById.get(source) : undefined;
    return tx ? { date: tx.date, rateSnapshotId: tx.rateSnapshotId, dangling: false } : { date: m.date, rateSnapshotId: m.rateSnapshotId, dangling: true };
  };
  // The fund movements matching `filter` with an economic date in `range`, in `c`, kept apart.
  const flowsOf = (filter: (m: FundMovementRow) => boolean, c: CurrencyCode, range: { from: string; to: string }): FundFlows & { dangling: boolean } => {
    const out = { contributions: [] as number[], spending: [] as number[], released: [] as number[], cover: [] as number[] };
    let dangling = false;
    for (const m of rows) {
      if (!filter(m)) continue;
      const d = datedOf(m);
      if (d.date < range.from || d.date > range.to) continue;
      const amount = movementAmountIn(state, { amount: m.amount, currency: m.currency, rateSnapshotId: d.rateSnapshotId }, c);
      if (isContribution(m)) {
        // An achieved goal shows no contributions after the day it was achieved (INV-13 normally prevents them anyway).
        const done = achievedOn(fundById.get(m.fundId));
        if (!done || d.date <= done) out.contributions.push(amount);
      } else if (m.kind === 'spend') {
        out.spending.push(-amount);
        if (d.dangling) dangling = true;
      } else if (m.kind === 'release' || m.kind === 'cover' || m.kind === 'adjust') {
        out.released.push(-amount);
        if (m.kind === 'cover') out.cover.push(-amount);
      }
      // 'reallocate' / 'follow_transfer' / 'follow_exchange' move money between funds or accounts: none of the three.
    }
    return { contributions: sumIn(out.contributions, c), spending: sumIn(out.spending, c), released: sumIn(out.released, c), cover: sumIn(out.cover, c), dangling };
  };
  const strip = ({ dangling: _d, ...f }: FundFlows & { dangling: boolean }): FundFlows => f;
  const totalsWithFlag = measured ? flowsOf(() => true, currency, measured) : null;
  const periodTotals = totalsWithFlag ? strip(totalsWithFlag) : null;
  const danglingSpends = !!totalsWithFlag?.dangling;

  // --- Cards (active funds, priority order) -----------------------------------------------------------------------------
  const projections = new Map(fundsProjection(state, now).map((p) => [p.fundId, p]));
  const toReporting = (amount: number, from: CurrencyCode) => roundIn(convertCurrency(amount, from, currency, rates), currency);
  const cards: GoalCard[] = fundsByPriority(state).map((fund) => {
    const projection = projections.get(fund.id)!;
    const progressAmount = fundProgressAmount(state, fund.id);
    const remaining = roundIn(Math.max(0, fund.targetAmount - progressAmount), fund.currency);
    const dueDate = fundDueDate(fund) ?? null;
    const required = dueDate && remaining > EPSILON ? fundRequiredMonthly(state, fund.id, now) : null;
    const requiredMonthly = required === null ? null : roundIn(required, fund.currency);
    const kind: EstimateKind =
      projection.status === 'completed' ? 'completed' : projection.status === 'projected' ? 'projected' : projection.hasSaving ? 'not_saving' : 'no_saving';
    return {
      fund,
      projection,
      progressAmount,
      remaining,
      reporting:
        fund.currency === currency
          ? null
          : {
              target: toReporting(fund.targetAmount, fund.currency),
              progressAmount: toReporting(progressAmount, fund.currency),
              remaining: toReporting(remaining, fund.currency),
              requiredMonthly: requiredMonthly === null ? null : toReporting(requiredMonthly, fund.currency),
            },
      holding: holdingOf(fund.id),
      dueDate,
      requiredMonthly,
      estimate: { kind, date: projection.projectedDate, paceMonths: projection.paceMonths },
      period: measured
        ? {
            native: strip(flowsOf((m) => m.fundId === fund.id, fund.currency, measured)),
            reporting: strip(flowsOf((m) => m.fundId === fund.id, currency, measured)),
          }
        : null,
    };
  });

  // --- Achieved and archived --------------------------------------------------------------------------------------------
  const achieved = achievedFunds(state);
  const archivedOnly = state.funds.filter((f) => f.archived && !f.achievedAt);
  const lifetime = { from: '0000-01-01', to: '9999-12-31' };
  const closed: ClosedFund[] = [...achieved, ...archivedOnly].map((fund) => ({
    fund,
    status: fund.achievedAt ? 'achieved' : 'archived',
    achievedOn: achievedOn(fund),
    holding: holdingOf(fund.id),
    contributed: flowsOf((m) => m.fundId === fund.id, fund.currency, lifetime).contributions,
    spent: fundSpent(state, fund.id),
  }));

  // --- Monthly contributions ------------------------------------------------------------------------------------------------
  const endKey = measured?.to ?? (period.to > today ? today : period.to);
  const endMonth = monthOf(endKey);
  const windowStart = shiftMonth(endMonth, -(MIN_TREND_MONTHS - 1));
  const firstMonth = monthOf(period.nominalFrom) < windowStart ? monthOf(period.nominalFrom) : windowStart;
  const startKey = state.settings.trackingStartDate;
  const trendFor = (scope: string, c: CurrencyCode, filter: (m: FundMovementRow) => boolean, existsFrom: string | null, required: number | null): ContributionTrend => {
    const months: TrendMonth[] = [];
    for (let m = firstMonth; m <= endMonth; m = shiftMonth(m, 1)) {
      const from = monthStart(m) < startKey ? startKey : monthStart(m);
      const to = monthEnd(m) > endKey ? endKey : monthEnd(m);
      const missing = to < from || (existsFrom !== null && monthEnd(m) < existsFrom);
      months.push({
        month: m,
        from,
        to,
        value: missing ? null : flowsOf(filter, c, { from, to }).contributions,
        inProgress: monthEnd(m) >= today && monthStart(m) <= today,
      });
    }
    return { scope, currency: c, months, required };
  };
  const trends: ContributionTrend[] = [
    trendFor('all', currency, () => true, null, null),
    ...cards.map((card) => trendFor(card.fund.id, card.fund.currency, (m) => m.fundId === card.fund.id, toDateKey(new Date(card.fund.createdAt)), card.requiredMonthly)),
  ];

  const pastEnd = measured && measured.to < today ? measured.to : null;
  const active = fundsByPriority(state);
  return {
    asOf: today,
    summary: {
      liquid: live.liquid.value,
      reserved: live.reserved.value,
      free: live.freeMoney.value,
      accountBacked,
      unresolved: natives(unresolvedNative).length > 0 ? { value: unresolvedValue, native: natives(unresolvedNative) } : null,
      activeGoals: active.filter((f) => f.type === 'goal').length,
      activeOtherFunds: active.filter((f) => f.type !== 'goal').length,
      achievedGoals: achieved.length,
      archived: archivedOnly.length,
      atPeriodEnd: pastEnd ? { date: pastEnd, reserved: pointValues(state, dailyStore, pastEnd, currency, now).metrics.reserved } : null,
    },
    measured,
    periodTotals,
    danglingSpends,
    cards,
    closed,
    trends,
  };
}
