// Phase 5a of docs/architecture/PROFESSIONAL_ANALYTICS_AND_COMPARISON_DESIGN.md: «الأهداف» — reserved vs free, the fund
// cards (the old «الصناديق» numbers), the period's contributions / spending / releases kept apart, the monthly
// contribution trend, achieved and archived funds; the copy. Synthetic data only. Run with: npm run test:logic
/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import * as ui from '@/components/analytics/goalsUi';
import { projectionPhrase } from '@/components/analytics/analyticsUi';
import * as analytics from '@/store/analytics';
import { comparePeriods } from '@/store/comparison';
import { goalsView, type GoalsView } from '@/store/goals';
import { overview } from '@/store/overview';
import { resolvePeriodChoice, type PeriodPreset } from '@/store/periods';
import type { FinanceState, Fund, UnresolvedMovement } from '@/store/types';
import { account, expense, findNonFinite, flowWorld, movement, RATES, recordOn, T0 } from './fixtures/synthetic';

const NOW = new Date(2026, 10, 26, 12, 0);
const CURRENCIES = ['EGP', 'SAR', 'USD'] as const;
const strip = (text: string) => text.replace(/[⁦-⁩‎]/g, '');
const cents = (x: number | null) => Math.round(x! * 100);

const fund = (id: string, extra: Partial<Fund> = {}): Fund => ({
  id,
  name: id,
  type: 'goal',
  targetAmount: 12_000,
  currency: 'EGP',
  priority: 2,
  linkedHoldingIds: [],
  createdAt: T0,
  updatedAt: T0,
  ...extra,
});
const unresolved = (id: string, fundId: string, amount: number, currency: string): UnresolvedMovement => ({
  id,
  fundId,
  amount,
  currency,
  date: '2026-08-01',
  rateSnapshotId: RATES.id,
  reason: 'ambiguous',
  updatedAt: T0,
});

// flowWorld (f-home: reserve 3,000 on 2 Nov, spend 1,500 on the 20 Nov purchase, release 200 on 21 Nov) plus a SAR
// goal with a deadline, an achieved goal, an archived emergency fund and a legacy unresolved reservation.
function goalsWorld(): FinanceState {
  const s = flowWorld();
  return {
    ...s,
    funds: [
      ...s.funds,
      fund('f-trip', { currency: 'SAR', targetAmount: 2_000, deadline: '2027-05-31', priority: 3 }),
      fund('f-car', { achievedAt: '2026-11-10T10:00:00.000Z', priority: 4 }),
      fund('f-old', { type: 'emergency', archived: true, priority: 5 }),
    ],
    reservationMovements: [
      ...s.reservationMovements,
      movement('m-trip1', 'reserve', 300, '2026-09-15', { fundId: 'f-trip', accountId: 'a-sar' }),
      movement('m-trip2', 'reserve', 200, '2026-10-15', { fundId: 'f-trip', accountId: 'a-sar' }),
      movement('m-car1', 'reserve', 1_000, '2026-11-05', { fundId: 'f-car' }),
      // After the day it was achieved (INV-13 prevents this; synthetic): never shown as a contribution.
      movement('m-car2', 'reserve', 400, '2026-11-15', { fundId: 'f-car' }),
      movement('m-old', 'reserve', 250, '2026-09-01', { fundId: 'f-old', accountId: 'a-egp2' }),
    ],
    transactions: [...s.transactions],
    unresolvedMovements: [unresolved('u-1', 'f-home', 120, 'EGP')],
  };
}

const periodOf = (state: FinanceState, preset: PeriodPreset = 'month') => resolvePeriodChoice(state, { preset }, NOW);
const view = (state: FinanceState, currency = 'EGP', preset: PeriodPreset = 'month', dailyStore = null as ReturnType<typeof recordOn> | null): GoalsView =>
  goalsView(state, { period: periodOf(state, preset), currency, now: NOW, dailyStore });
const overviewPoint = (state: FinanceState, currency: string) =>
  overview(state, { period: periodOf(state), alignment: 'elapsed', currency, now: NOW, dailyStore: null }).current.metrics;

// --- Reconciliation -----------------------------------------------------------------------------------------------------

describe('reconciliation: reserved = the Overview, reserved + free = liquid', () => {
  for (const currency of CURRENCIES) {
    it(`Σ of every fund's reservations = the Overview's reserved; account-backed + legacy = reserved (${currency})`, () => {
      const s = goalsWorld();
      const v = view(s, currency);
      const o = overviewPoint(s, currency);
      const perFund = [...v.cards.map((c) => c.holding.value), ...v.closed.map((c) => c.holding.value)];
      assert.equal(cents(v.summary.reserved), cents(o.reserved.value));
      assert.equal(perFund.reduce((a, b) => a + cents(b), 0), cents(o.reserved.value));
      assert.equal(cents(v.summary.accountBacked) + cents(v.summary.unresolved!.value), cents(v.summary.reserved));
    });

    it(`reserved + free = liquid exactly, and free = the Overview's free money (${currency})`, () => {
      const s = goalsWorld();
      const v = view(s, currency);
      const o = overviewPoint(s, currency);
      assert.equal(cents(v.summary.reserved) + cents(v.summary.free), cents(v.summary.liquid));
      assert.equal(v.summary.free, o.freeMoney.value);
      assert.equal(v.summary.liquid, o.liquid.value);
    });
  }

  it('with a rounding trap (two SAR accounts of 0.01) the three still reconcile', () => {
    const s = { ...goalsWorld(), accounts: [...goalsWorld().accounts, account('a-s1', 'SAR', 0.01), account('a-s2', 'SAR', 0.01)] };
    for (const currency of CURRENCIES) {
      const v = view(s, currency);
      assert.equal(cents(v.summary.reserved) + cents(v.summary.free), cents(v.summary.liquid));
    }
  });
});

describe('the old «الصناديق» numbers are unchanged', () => {
  for (const currency of CURRENCIES) {
    it(`every card carries fundsProjection's own figures, in priority order, active funds only (${currency})`, () => {
      const s = goalsWorld();
      const v = view(s, currency);
      const old = analytics.fundsProjection(s, NOW);
      assert.deepEqual(v.cards.map((c) => c.projection), old);
      assert.deepEqual(v.cards.map((c) => c.fund.id), ['f-home', 'f-trip']);
    });
  }

  it('the projected / completed wording is the old card text', () => {
    const v = view(goalsWorld());
    for (const card of v.cards) {
      if (card.estimate.kind === 'projected' && card.estimate.paceMonths > 0) assert.equal(ui.estimateText(card), projectionPhrase(card.projection));
    }
  });
});

// --- The period's movements, kept apart -----------------------------------------------------------------------------------

describe('contributions, goal spending and releases are three separate things', () => {
  it('November: 3,000 + 1,000 put in, 1,500 spent «من صندوق», 200 released', () => {
    const v = view(goalsWorld());
    assert.deepEqual(v.periodTotals, { contributions: 4_000, spending: 1_500, released: 200, cover: 0 });
    const home = v.cards.find((c) => c.fund.id === 'f-home')!;
    assert.deepEqual(home.period!.native, { contributions: 3_000, spending: 1_500, released: 200, cover: 0 });
  });

  it('total contributions = the Overview engine\'s fundContributions (achieved goals counted up to their day)', () => {
    const s = goalsWorld();
    const p = periodOf(s);
    const c = comparePeriods(s, { current: p, alignment: 'elapsed', currency: 'EGP', includeOneTime: true });
    // The engine counts every contribution; the goals view leaves out the one dated after f-car was achieved.
    assert.equal(c.current.metrics.fundContributions.value, 4_400);
    assert.equal(view(s).periodTotals!.contributions, 4_000);
  });

  it('contributions are never expenses: a reservation changes no spending figure', () => {
    const s = goalsWorld();
    const more = { ...s, reservationMovements: [...s.reservationMovements, movement('m-x', 'reserve', 5_000, '2026-11-24')] };
    const a = comparePeriods(s, { current: periodOf(s), alignment: 'elapsed', currency: 'EGP', includeOneTime: true }).current.metrics;
    const b = comparePeriods(more, { current: periodOf(more), alignment: 'elapsed', currency: 'EGP', includeOneTime: true }).current.metrics;
    assert.equal(b.expense.value, a.expense.value);
    assert.equal(b.net.value, a.net.value);
    assert.equal(view(more).periodTotals!.contributions, view(s).periodTotals!.contributions + 5_000);
  });

  it('goal spending never lowers the saving pace', () => {
    const s = goalsWorld();
    const spent = {
      ...s,
      transactions: [...s.transactions, expense('e-trip', 150, '2026-11-24', { accountId: 'a-sar', currency: 'SAR' })],
      reservationMovements: [...s.reservationMovements, movement('m-tspend', 'spend', -150, '2026-11-24', { fundId: 'f-trip', accountId: 'a-sar', sourceTransactionId: 'e-trip' })],
    };
    const pace = (st: FinanceState) => view(st).cards.find((c) => c.fund.id === 'f-trip')!.projection.pace;
    assert.equal(pace(spent), pace(s));
    assert.equal(view(spent).cards.find((c) => c.fund.id === 'f-trip')!.period!.native.spending, 150);
  });

  it('goal spending is dated by its expense; a spend whose expense is gone by its own date, flagged', () => {
    const s = goalsWorld();
    // The purchase is backdated to October while its spend movement was made on 20 Nov.
    const back = { ...s, transactions: s.transactions.map((t) => (t.id === 'e-home' ? { ...t, date: '2026-10-30' } : t)) };
    assert.equal(view(back).periodTotals!.spending, 0);
    assert.equal(view(back, 'EGP', 'lastMonth').periodTotals!.spending, 1_500);
    const gone = { ...s, transactions: s.transactions.filter((t) => t.id !== 'e-home') };
    const v = view(gone);
    assert.equal(v.periodTotals!.spending, 1_500);
    assert.equal(v.danglingSpends, true);
    assert.equal(view(s).danglingSpends, false);
  });

  it('a cover counts as released, and is said apart', () => {
    const s = goalsWorld();
    const covered = { ...s, reservationMovements: [...s.reservationMovements, movement('m-cov', 'cover', -300, '2026-11-23')] };
    const t = view(covered).periodTotals!;
    assert.equal(t.released, 500);
    assert.equal(t.cover, 300);
    assert.equal(strip(ui.RELEASE_NOTE(t.cover, 'EGP')!), 'منهم ج.م 300 اتاخدوا يغطّوا مصاريف.');
  });

  it('a period before tracking has no figures (null, never zeros)', () => {
    const s = goalsWorld();
    const p = resolvePeriodChoice(s, { preset: 'custom', custom: { from: '2026-01-01', to: '2026-01-31' } }, NOW);
    const v = goalsView(s, { period: p, currency: 'EGP', now: NOW, dailyStore: null });
    assert.equal(v.measured, null);
    assert.equal(v.periodTotals, null);
    assert.ok(v.cards.every((c) => c.period === null));
  });
});

// --- Cards ------------------------------------------------------------------------------------------------------------------

describe('fund cards', () => {
  it('native first, reporting underneath; remaining; required monthly only with a target date', () => {
    const v = view(goalsWorld(), 'EGP');
    const trip = v.cards.find((c) => c.fund.id === 'f-trip')!;
    assert.equal(trip.fund.currency, 'SAR');
    assert.equal(trip.progressAmount, 500);
    assert.equal(trip.remaining, 1_500);
    assert.equal(trip.reporting!.target, 25_000);
    assert.equal(trip.reporting!.remaining, 18_750);
    assert.equal(trip.dueDate, '2027-05-31');
    assert.ok(trip.requiredMonthly! > 0);
    assert.equal(trip.reporting!.requiredMonthly, Math.round(trip.requiredMonthly! * 12.5 * 100) / 100);
    const home = v.cards.find((c) => c.fund.id === 'f-home')!;
    assert.equal(home.reporting, null);
    assert.equal(home.dueDate, null);
    assert.equal(home.requiredMonthly, null);
    assert.deepEqual(home.holding.unresolved, [{ currency: 'EGP', amount: 120 }]);
  });

  it('estimate: projected, or why not (no saving at all, nothing saved net, running month only)', () => {
    const s = goalsWorld();
    const none = { ...s, funds: [...s.funds, fund('f-new', { priority: 6 })] };
    const fresh = view(none).cards.find((c) => c.fund.id === 'f-new')!;
    assert.equal(fresh.estimate.kind, 'no_saving');
    assert.equal(fresh.estimate.date, null);
    assert.ok(ui.estimateText(fresh).includes('لسه مفيش تحويش'));

    const undone = { ...s, reservationMovements: [...s.reservationMovements, movement('m-u1', 'reserve', 500, '2026-10-03', { fundId: 'f-trip', accountId: 'a-sar' }), movement('m-u2', 'release', -1_000, '2026-10-20', { fundId: 'f-trip', accountId: 'a-sar' })] };
    const flat = view(undone).cards.find((c) => c.fund.id === 'f-trip')!;
    assert.equal(flat.estimate.kind, 'not_saving');
    assert.ok(ui.estimateText(flat).includes('مفيش تحويش صافي'));

    const thisMonth = { ...s, funds: [...s.funds, fund('f-now', { priority: 7, createdAt: '2026-11-03T08:00:00.000Z' })], reservationMovements: [...s.reservationMovements, movement('m-now', 'reserve', 1_000, '2026-11-04', { fundId: 'f-now' })] };
    const running = view(thisMonth).cards.find((c) => c.fund.id === 'f-now')!;
    assert.equal(running.estimate.kind, 'projected');
    assert.equal(running.estimate.paceMonths, 0);
    assert.ok(ui.estimateText(running).endsWith('(على تحويش الشهر ده بس)'));
  });
});

// --- Achieved and archived -----------------------------------------------------------------------------------------------

describe('achieved and archived funds', () => {
  it('are out of the cards, in the closed list; counts are the current status', () => {
    const v = view(goalsWorld());
    assert.deepEqual(v.closed.map((c) => [c.fund.id, c.status]), [['f-car', 'achieved'], ['f-old', 'archived']]);
    assert.equal(v.summary.activeGoals, 2);
    assert.equal(v.summary.activeOtherFunds, 0);
    assert.equal(v.summary.achievedGoals, 1);
    assert.equal(v.summary.archived, 1);
    assert.ok(!v.cards.some((c) => c.fund.id === 'f-car' || c.fund.id === 'f-old'));
  });

  it('an achieved goal shows no contribution after the day it was achieved; reopened, it does', () => {
    const s = goalsWorld();
    const car = view(s).closed.find((c) => c.fund.id === 'f-car')!;
    assert.equal(car.achievedOn, '2026-11-10');
    assert.equal(car.contributed, 1_000);
    const reopened = { ...s, funds: s.funds.map((f) => (f.id === 'f-car' ? { ...f, achievedAt: undefined } : f)) };
    const card = view(reopened).cards.find((c) => c.fund.id === 'f-car')!;
    assert.equal(card.period!.native.contributions, 1_400);
  });

  it('the achieved line says it is the current status', () => {
    assert.equal(ui.closedLine({ status: 'archived', achievedOn: null }), 'مؤرشف');
    assert.ok(ui.closedLine({ status: 'achieved', achievedOn: '2026-11-10' }).includes('حسب حالته دلوقتي'));
  });
});

// --- History ---------------------------------------------------------------------------------------------------------------

describe('reserved at a past date: daily snapshots only', () => {
  it('a period that ended before today: unavailable without a record, recorded with one', () => {
    const s = goalsWorld();
    const none = view(s, 'EGP', 'lastMonth');
    assert.equal(none.summary.atPeriodEnd!.date, '2026-10-31');
    assert.equal(none.summary.atPeriodEnd!.reserved.value, null);
    assert.equal(none.summary.atPeriodEnd!.reserved.quality, 'unavailable');
    const recorded = view(s, 'EGP', 'lastMonth', recordOn(s, '2026-10-31'));
    assert.equal(recorded.summary.atPeriodEnd!.reserved.quality, 'recorded');
    assert.ok(recorded.summary.atPeriodEnd!.reserved.value! > 0);
    assert.equal(view(s).summary.atPeriodEnd, null);
  });
});

describe('monthly contribution trend', () => {
  it('months before the fund existed are not drawn; values are contributions; the running month is marked', () => {
    const s = { ...goalsWorld(), funds: goalsWorld().funds.map((f) => (f.id === 'f-trip' ? { ...f, createdAt: '2026-09-10T08:00:00.000Z' } : f)) };
    const v = view(s);
    const trip = v.trends.find((t) => t.scope === 'f-trip')!;
    assert.equal(trip.currency, 'SAR');
    const by = (m: string) => trip.months.find((x) => x.month === m)!;
    assert.equal(by('2026-08').value, null);
    assert.equal(by('2026-09').value, 300);
    assert.equal(by('2026-10').value, 200);
    assert.equal(by('2026-11').value, 0);
    assert.equal(by('2026-11').inProgress, true);
    assert.ok(trip.required! > 0);
    const all = v.trends.find((t) => t.scope === 'all')!;
    assert.equal(all.required, null);
    assert.equal(all.months.find((m) => m.month === '2026-11')!.value, v.periodTotals!.contributions);
    // Months before tracking (Aug 2026 is the tracking start; June and July are not drawn).
    assert.equal(all.months.find((m) => m.month === '2026-06')!.value, null);
  });
});

describe('no NaN / Infinity, read-only', () => {
  it('every preset × currency', () => {
    const s = goalsWorld();
    for (const preset of ['month', 'lastMonth', 'thisWeek', '3m', '12m', 'sinceStart'] as PeriodPreset[]) {
      for (const currency of CURRENCIES) assert.equal(findNonFinite(view(s, currency, preset)), null, `${preset} ${currency}`);
    }
  });

  it('a deep-frozen state gives the same view and is unchanged', () => {
    const deepFreeze = <T,>(o: T): T => {
      if (o && typeof o === 'object' && !Object.isFrozen(o)) {
        Object.freeze(o);
        for (const x of Object.values(o)) deepFreeze(x);
      }
      return o;
    };
    const s = goalsWorld();
    const before = JSON.stringify(s);
    const frozen = deepFreeze(structuredClone(s));
    assert.deepEqual(JSON.parse(JSON.stringify(view(frozen, 'SAR'))), JSON.parse(JSON.stringify(view(s, 'SAR'))));
    assert.equal(JSON.stringify(s), before);
  });

  it('no funds at all: empty cards and closed list, zero reserved (a real zero: nothing is reserved)', () => {
    const s = { ...flowWorld(), funds: [], reservationMovements: [] };
    const v = view(s);
    assert.deepEqual(v.cards, []);
    assert.deepEqual(v.closed, []);
    assert.equal(v.summary.reserved, 0);
    assert.equal(v.summary.unresolved, null);
  });
});

// --- Copy -------------------------------------------------------------------------------------------------------------------

describe('goals copy', () => {
  it('flows line lists only what happened', () => {
    assert.equal(strip(ui.flowsLine({ contributions: 3_000, spending: 1_500, released: 200, cover: 0 }, 'EGP')), 'في الفترة دي: حوّشت ج.م 3,000 · صرفت منه ج.م 1,500 · رجّعت منه ج.م 200');
    assert.equal(ui.flowsLine({ contributions: 0, spending: 0, released: 0, cover: 0 }, 'EGP'), 'مفيش حركة في الصندوق ده في الفترة دي.');
  });

  it('counts, required, remaining, native list', () => {
    assert.equal(ui.countsLine(2, 1, 1), '2 أهداف شغالة · 1 صندوق تاني · 1 هدف اتحقق');
    assert.equal(ui.countsLine(1, 0, 3), '1 هدف شغال · 3 أهداف اتحققت');
    assert.ok(strip(ui.requiredText(250, 'SAR', '2027-05-31')).startsWith('المطلوب: ر.س 250 في الشهر عشان يخلص'));
    assert.equal(strip(ui.remainingText(1_500, 'SAR')), 'فاضل ر.س 1,500');
    assert.equal(ui.remainingText(0, 'SAR'), 'وصل للمبلغ');
    assert.equal(strip(ui.nativeList([{ currency: 'EGP', amount: 3_000 }, { currency: 'SAR', amount: 200 }])), 'ج.م 3,000 + ر.س 200');
  });

  it('the honesty notes say what limits the figures', () => {
    assert.ok(ui.CONTRIBUTIONS_NOTE.includes('بيوم ما اتعملوا'));
    assert.ok(ui.SPENDING_NOTE.includes('اتعدّل أو اتمسح'));
    assert.ok(ui.NOT_EXPENSE_NOTE.includes('مش مصروف'));
  });
});
