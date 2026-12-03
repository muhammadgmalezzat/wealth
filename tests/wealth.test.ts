// Phase 4 of docs/architecture/PROFESSIONAL_ANALYTICS_AND_COMPARISON_DESIGN.md: «الثروة» — today's composition,
// liquidity, currency exposure, accounts, gold, and the period's history from the daily snapshots; the chart geometry
// and the UI copy. Synthetic data only. Run with: npm run test:logic
/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { stackedLayout } from '@/components/analytics/seriesLayout';
import { formatMoney } from '@/components/ui/formatMoney';
import * as ui from '@/components/analytics/wealthUi';
import * as analytics from '@/store/analytics';
import { emptyDailyStore } from '@/store/dailySnapshots';
import { overview } from '@/store/overview';
import { resolvePeriodChoice } from '@/store/periods';
import * as sel from '@/store/selectors';
import type { FinanceState, Holding, Receivable } from '@/store/types';
import { CONCENTRATION_NOTE_TENTHS, hasRecordedCost, wealthView, type WealthView } from '@/store/wealth';
import { account, findNonFinite, flowWorld, movement, RATES, recordOn, T0 } from './fixtures/synthetic';

const NOW = new Date(2026, 10, 26, 12, 0);
const strip = (text: string) => text.replace(/[⁦-⁩‎]/g, '');
const CURRENCIES = ['EGP', 'SAR', 'USD'] as const;

const gold = (id: string, karat: 18 | 21 | 24, grams: number, cost: number, extra: Partial<Holding> = {}): Holding =>
  ({ id, type: 'gold', name: id, weightGrams: grams, karat, purchaseCost: { amount: cost, currency: 'EGP' }, purchaseRateSnapshotId: RATES.id, purchaseDate: '2026-09-01', country: 'EG', updatedAt: T0, ...extra }) as Holding;

// flowWorld plus a cash account, a wallet, a USD holding, a 21k gold holding WITHOUT a cost and a liability.
function wealthWorld(): FinanceState {
  const s = flowWorld();
  return {
    ...s,
    accounts: [...s.accounts, account('a-cash', 'EGP', 2_500, { type: 'cash' }), account('a-wallet', 'EGP', 750, { type: 'wallet' })],
    holdings: [
      ...s.holdings,
      gold('h-21', 21, 10, 0),
      { id: 'h-usd', type: 'currency', name: 'دولارات', currency: 'USD', quantity: 200, purchaseCost: { amount: 9_800, currency: 'EGP' }, purchaseRateSnapshotId: RATES.id, country: 'EG', updatedAt: T0 },
    ],
    liabilities: [{ id: 'l-car', name: 'قسط', principal: 3_000, currency: 'EGP', startDate: '2026-08-01', country: 'EG', updatedAt: T0 }],
  };
}

const periodOf = (state: FinanceState, preset: 'month' | '3m' = 'month') => resolvePeriodChoice(state, { preset }, NOW);
const view = (state: FinanceState, currency = 'EGP', dailyStore = null as ReturnType<typeof emptyDailyStore> | null): WealthView =>
  wealthView(state, { period: periodOf(state), currency, now: NOW, dailyStore });
const overviewNetWorth = (state: FinanceState, currency: string) =>
  overview(state, { period: periodOf(state), alignment: 'elapsed', currency, now: NOW, dailyStore: null }).current.metrics.netWorth.value;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

// --- Reconciliation ------------------------------------------------------------------------------------------------

describe('reconciliation: composition = the Overview net worth, gold = the Assets screen', () => {
  for (const currency of CURRENCIES) {
    it(`composition total = Overview net worth = netWorth selector (${currency})`, () => {
      const s = wealthWorld();
      const w = view(s, currency);
      assert.equal(w.composition.netWorth, overviewNetWorth(s, currency));
      assert.equal(w.composition.netWorth, sel.netWorth(s, currency));
      // The donut's classes add up to everything owned; minus overdrafts = total assets (the Assets hero).
      assert.equal(w.composition.grossAssets, Math.round(sum(w.composition.classes.map((c) => c.value)) * 100) / 100);
      assert.equal(w.composition.totalAssets, sel.totalAssets(s, currency));
      assert.equal(w.composition.liabilities!.value, sel.liabilitiesTotal(s, currency));
      // The exposure rows add up to the same net worth.
      assert.equal(Math.round(sum(w.exposure.rows.map((r) => r.value)) * 100) / 100, w.composition.netWorth);
    });

    it(`gold value = the Assets screen's gold (Σ holdingValue) and moneyMap's (${currency})`, () => {
      const s = wealthWorld();
      const g = view(s, currency).gold!;
      // The Assets screen values each gold holding with holdingValue in the reporting currency.
      const holdingsGold = s.holdings.filter((h) => h.type === 'gold').map((h) => sel.holdingValue(s, h, currency));
      assert.equal(g.value, Math.round(sum(holdingsGold) * 100) / 100);
      const map = analytics.moneyMap(s, currency);
      assert.equal(g.value, map.gold.value);
      assert.equal(g.grams, sel.goldTotals(s, currency).totalGrams);
      // Per karat: the same grams and value as the old money map rows.
      for (const r of g.rows) {
        const old = map.gold.rows.find((o) => o.karat === r.karat)!;
        assert.equal(r.grams, old.grams);
        assert.equal(r.value, old.value);
      }
      // The gold class of the composition and the gold exposure row are the same figure.
      assert.equal(view(s, currency).composition.classes.find((c) => c.id === 'gold')!.value, g.value);
      assert.equal(view(s, currency).exposure.rows.find((r) => r.key === 'gold')!.value, g.value);
    });
  }

  it('liquid / reserved / free are the Overview figures; reserved + free = liquid (EGP-only, exact)', () => {
    const s = { ...wealthWorld(), accounts: wealthWorld().accounts.filter((a) => a.currency === 'EGP') };
    const w = view(s);
    const o = overview(s, { period: periodOf(s), alignment: 'elapsed', currency: 'EGP', now: NOW, dailyStore: null }).current.metrics;
    assert.equal(w.liquidity.liquid, o.liquid.value);
    assert.equal(w.liquidity.reserved, o.reserved.value);
    assert.equal(w.liquidity.free, o.freeMoney.value);
    assert.equal(Math.round((w.liquidity.reserved! + w.liquidity.free!) * 100) / 100, w.liquidity.liquid);
    assert.equal(w.liquidity.nonLiquid, sel.holdingsTotal(s, 'EGP'));
  });
});

describe('decision 7: reserved + free = liquid on screen, exactly', () => {
  it('a rounding gap the per-currency free money would show is closed by deriving free = liquid − reserved', () => {
    // Two SAR accounts of 0.01: each is ج.م 0.13 (liquid 0.26), but 0.02 SAR valued together would be ج.م 0.25.
    const s = { ...flowWorld(), accounts: [account('a1', 'SAR', 0.01), account('a2', 'SAR', 0.01)], transactions: [], reservationMovements: [], holdings: [] };
    const o = overview(s, { period: periodOf(s), alignment: 'elapsed', currency: 'EGP', now: NOW, dailyStore: null }).current.metrics;
    const w = view(s, 'EGP');
    assert.equal(w.liquidity.liquid, 0.26);
    assert.equal(w.liquidity.free, 0.26);
    assert.equal(w.liquidity.free, o.freeMoney.value);
    assert.equal(w.liquidity.reserved, o.reserved.value);
    assert.equal(Math.round((w.liquidity.reserved! + w.liquidity.free!) * 100) / 100, w.liquidity.liquid);
  });

  for (const currency of CURRENCIES) {
    it(`reserved + free = liquid with reservations in several currencies (${currency})`, () => {
      const s = wealthWorld();
      const multi = { ...s, reservationMovements: [...s.reservationMovements, movement('m-sar', 'reserve', 333.33, '2026-11-25', { accountId: 'a-sar' })] };
      const w = view(multi, currency);
      const cents = (x: number) => Math.round(x * 100);
      assert.equal(cents(w.liquidity.reserved!) + cents(w.liquidity.free!), cents(w.liquidity.liquid));
    });
  }
});

describe('shares add up to 100%', () => {
  for (const currency of CURRENCIES) {
    it(`classes, exposure, accounts + holdings, liquid split (${currency})`, () => {
      const s = wealthWorld();
      const w = view(s, currency);
      assert.equal(sum(w.composition.classes.map((c) => c.tenths)), 1000);
      assert.ok(w.exposure.sharesShown);
      assert.equal(sum(w.exposure.rows.map((r) => r.tenths!)), 1000);
      assert.ok(w.liquidity.liquidTenths !== null && w.liquidity.liquidTenths > 0 && w.liquidity.liquidTenths < 1000);
      // Account shares are on the same scale as the classes (share of everything owned): with the holdings' share
      // (the gold and currency classes) they make 1000.
      const holdingTenths = w.composition.classes.filter((c) => c.id === 'gold' || c.id === 'currencyHoldings').map((c) => c.tenths);
      const accounts = sum(w.accounts.rows.map((r) => r.tenths!));
      assert.ok(Math.abs(accounts + sum(holdingTenths) - 1000) <= 2, `accounts ${accounts} + holdings ${sum(holdingTenths)}`);
    });
  }

  it('no shares (never NaN) when net worth is not positive, or a currency is negative', () => {
    const s = { ...wealthWorld(), liabilities: [{ id: 'l-big', name: 'قرض', principal: 1_000_000, currency: 'EGP', startDate: '2026-08-01', country: 'EG', updatedAt: T0 }] };
    const w = view(s);
    assert.ok(w.composition.netWorth < 0);
    assert.equal(w.exposure.sharesShown, false);
    assert.equal(w.exposure.noShareReason, 'net_worth_not_positive');
    assert.ok(w.exposure.rows.every((r) => r.tenths === null));
    assert.equal(w.gold!.shareOfNetWorth, null);
    assert.equal(findNonFinite(w), null);

    const sarDebt = { ...wealthWorld(), liabilities: [{ id: 'l-sar', name: 'دين', principal: 5_000, currency: 'SAR', startDate: '2026-08-01', country: 'SA', updatedAt: T0 }] };
    const w2 = view(sarDebt);
    assert.ok(w2.composition.netWorth > 0);
    assert.equal(w2.exposure.noShareReason, 'negative_row');
    assert.ok(w2.exposure.rows.some((r) => r.value < 0));
  });
});

// --- Composition details --------------------------------------------------------------------------------------------

describe('composition', () => {
  it('liabilities: null when none are recorded (never a fabricated zero); the line says «مش متسجّلة»', () => {
    const s = { ...wealthWorld(), liabilities: [] };
    const w = view(s);
    assert.equal(w.composition.liabilities, null);
    assert.equal(w.composition.netWorth, w.composition.totalAssets);
    const line = ui.compositionLines(w.composition).find((l) => l.label === 'الالتزامات')!;
    assert.equal(line.amount, null);
    assert.equal(line.note, 'مش متسجّلة');
  });

  it('a recorded liability that is paid off shows a real 0', () => {
    const s = wealthWorld();
    const paid = { ...s, liabilities: [{ ...s.liabilities[0], principal: 0 }] };
    assert.deepEqual(view(paid).composition.liabilities, { value: 0, count: 1 });
  });

  it('receivables are shown apart and never change any figure', () => {
    const s = wealthWorld();
    const r: Receivable = { id: 'r-1', label: 'أحمد', kind: 'other', amount: 1_500, currency: 'EGP', createdAt: T0, updatedAt: T0 };
    const without = view(s);
    const withR = view({ ...s, receivables: [r] });
    assert.equal(without.openReceivables, null);
    assert.equal(withR.openReceivables, 1_500);
    assert.equal(withR.composition.netWorth, without.composition.netWorth);
    assert.deepEqual(withR.exposure.rows, without.exposure.rows);
    assert.equal(strip(ui.receivablesLine(1_500, 'EGP')), 'فلوس ليّا غير محصّلة: ج.م 1,500 (مش داخلة في صافي الثروة)');
  });

  it('reservations never add to the assets (INV-A4) and only move money from free to reserved', () => {
    const s = wealthWorld();
    const extra = { ...s, reservationMovements: [...s.reservationMovements, movement('m-more', 'reserve', 1_000, '2026-11-25')] };
    const a = view(s);
    const b = view(extra);
    assert.equal(b.composition.netWorth, a.composition.netWorth);
    assert.equal(b.liquidity.liquid, a.liquidity.liquid);
    assert.equal(b.liquidity.reserved! - a.liquidity.reserved!, 1_000);
    assert.equal(a.liquidity.free! - b.liquidity.free!, 1_000);
  });

  it('an account below zero is not a slice: it is subtracted apart, ranked apart, and the totals still reconcile', () => {
    const s = wealthWorld();
    const od = { ...s, accounts: [...s.accounts, account('a-od', 'EGP', -400, { allowNegative: true })] };
    const w = view(od);
    assert.deepEqual(w.composition.overdrawn, { value: 400, count: 1 });
    assert.ok(w.composition.classes.every((c) => c.value > 0));
    assert.equal(w.composition.totalAssets, Math.round((w.composition.grossAssets - 400) * 100) / 100);
    assert.equal(w.composition.netWorth, sel.netWorth(od, 'EGP'));
    assert.equal(w.accounts.overdrawn.map((r) => r.id).join(), 'a-od');
    assert.ok(!w.accounts.rows.some((r) => r.id === 'a-od'));
    assert.equal(ui.compositionLines(w.composition)[1].sign, '−');
    // With an overdraft, liquid + non-liquid is not "everything owned", so the liquid split shows no share.
    assert.equal(w.liquidity.liquidTenths, null);
  });

  it('classes come from the account type (bank / cash / wallet) and the holding type', () => {
    const w = view(wealthWorld());
    const ids = w.composition.classes.map((c) => c.id).sort();
    assert.deepEqual(ids, ['bank', 'cash', 'currencyHoldings', 'gold', 'wallet']);
    for (let i = 1; i < w.composition.classes.length; i++) assert.ok(w.composition.classes[i - 1].value >= w.composition.classes[i].value);
  });

  it('accounts are ranked by value; empty accounts are counted, not listed', () => {
    const w = view(wealthWorld());
    for (let i = 1; i < w.accounts.rows.length; i++) assert.ok(w.accounts.rows[i - 1].value >= w.accounts.rows[i].value);
    const s = { ...wealthWorld(), accounts: [...wealthWorld().accounts, account('a-empty', 'EGP', 0)] };
    assert.equal(view(s).accounts.emptyCount, view(wealthWorld()).accounts.emptyCount + 1);
  });
});

// --- Concentration --------------------------------------------------------------------------------------------------

describe('concentration note (neutral, informational)', () => {
  it('only from the threshold up, and never for a single item', () => {
    const one = { ...flowWorld(), accounts: [account('a-only', 'EGP', 50_000)], holdings: [], transactions: [], reservationMovements: [] };
    assert.deepEqual(view(one).concentration, []);
    const skewed = { ...one, accounts: [account('a-big', 'EGP', 90_000), account('a-small', 'EGP', 10_000)] };
    const notes = view(skewed).concentration;
    assert.deepEqual(notes, [{ kind: 'account', id: 'a-big', tenths: 900 }]);
    assert.ok(notes[0].tenths >= CONCENTRATION_NOTE_TENTHS);
    const even = { ...one, accounts: [account('a-1', 'EGP', 50_000), account('a-2', 'EGP', 50_000), account('a-3', 'EGP', 50_000, { type: 'cash' })] };
    assert.deepEqual(view(even).concentration.filter((n) => n.kind === 'account'), []);
  });

  it('the text states the share, without advice', () => {
    const t = strip(ui.concentrationText({ kind: 'account', id: 'a-big', tenths: 900 }, () => 'الأهلي'));
    assert.equal(t, 'حساب «الأهلي» لوحده فيه 90% من كل اللي تملكه.');
    assert.equal(strip(ui.concentrationText({ kind: 'class', id: 'gold', tenths: 640 }, () => '')), '64% من كل اللي تملكه ذهب.');
    for (const word of ['لازم', 'المفروض', 'ننصح', 'خطر', 'حد أقصى']) assert.ok(!t.includes(word));
  });
});

// --- Currency exposure ------------------------------------------------------------------------------------------------

describe('currency exposure', () => {
  it('native amounts per currency = the money map; gold is its own row; rates for the other currencies', () => {
    const s = wealthWorld();
    const w = view(s, 'EGP');
    const map = analytics.moneyMap(s, 'EGP');
    for (const row of map.liquid) {
      const r = w.exposure.rows.find((x) => x.key === row.currency)!;
      assert.equal(r.parts!.accounts, row.native);
    }
    const egp = w.exposure.rows.find((r) => r.key === 'EGP')!;
    assert.equal(egp.parts!.liabilities, 3_000);
    assert.equal(egp.rate, null);
    const usd = w.exposure.rows.find((r) => r.key === 'USD')!;
    assert.equal(usd.native, 200);
    assert.equal(usd.value, 10_000);
    assert.equal(usd.rate, 50);
    const sar = w.exposure.rows.find((r) => r.key === 'SAR')!;
    assert.equal(sar.rate, 12.5);
    const g = w.exposure.rows.find((r) => r.key === 'gold')!;
    assert.equal(g.native, null);
    assert.equal(g.grams, 10.5);
    assert.equal(strip(ui.rateText('SAR', 12.5, 'EGP')), 'ر.س 1 = ج.م 12.5');
  });

  it('changing the reporting currency changes values, never native amounts (INV-A2)', () => {
    const s = wealthWorld();
    const a = view(s, 'EGP').exposure.rows;
    const b = view(s, 'USD').exposure.rows;
    for (const r of a) assert.equal(b.find((x) => x.key === r.key)!.native, r.native);
  });
});

// --- Gold -----------------------------------------------------------------------------------------------------------------

describe('gold analytics', () => {
  it('cost, average cost and the difference only where a cost is recorded; the rest is said, not estimated', () => {
    const s = wealthWorld();
    const g = view(s).gold!;
    // 0.5 g 24k bought for 4,000; 10 g 21k with no cost.
    assert.equal(g.grams, 10.5);
    assert.equal(g.costed!.grams, 0.5);
    assert.equal(g.costed!.cost, 4_000);
    assert.equal(g.costed!.avgCostPerGram, 8_000);
    assert.equal(g.costed!.value, 3_000); // 0.5 × 6,000
    assert.equal(g.costed!.pnl, -1_000);
    assert.equal(g.uncostedGrams, 10);
    assert.equal(g.uncostedCount, 1);
    const k21 = g.rows.find((r) => r.karat === 21)!;
    assert.equal(k21.costed, null);
    assert.equal(k21.uncostedGrams, 10);
    assert.equal(k21.pricePerGram, 5_250);
    assert.equal(strip(ui.partialCostNote(g)!), 'التكلفة متسجلة لـ 0.5 جم من 10.5 جم بس؛ الفرق محسوب عليهم بس.');
  });

  it('no gold with a cost → no cost, no difference (never the whole value as a gain)', () => {
    const s = { ...wealthWorld(), holdings: [gold('h-a', 21, 5, 0), gold('h-b', 18, 2, 0)] };
    const g = view(s).gold!;
    assert.equal(g.costed, null);
    assert.ok(g.rows.every((r) => r.costed === null));
    assert.equal(ui.partialCostNote(g), null);
    assert.equal(ui.NO_COST, 'التكلفة مش متسجلة');
    assert.ok(!hasRecordedCost({ purchaseCost: { amount: 0 } }) && hasRecordedCost({ purchaseCost: { amount: 1 } }));
  });

  it('share of net worth; no gold → null section', () => {
    const s = wealthWorld();
    const w = view(s);
    assert.equal(w.gold!.shareOfNetWorth, w.gold!.value / w.composition.netWorth);
    assert.equal(view({ ...s, holdings: [] }).gold, null);
  });

  it('the realized-gains statement says it is not computed, and why', () => {
    assert.ok(ui.REALIZED_NOTE.includes('مش محسوبين'));
    assert.ok(ui.REALIZED_NOTE.includes('بيع'));
  });
});

// --- History (daily snapshots only) -----------------------------------------------------------------------------------

describe('history from the daily snapshots', () => {
  it('days without a record are gaps (null), never zeros; recorded days and today have values', () => {
    const s = wealthWorld();
    let store = recordOn(s, '2026-11-20');
    store = recordOn(s, '2026-11-22', store);
    const w = view(s, 'EGP', store);
    const day = (d: string) => w.history.days.find((x) => x.date === d)!;
    assert.equal(w.history.days[0].date, '2026-11-01');
    assert.equal(w.history.days[w.history.days.length - 1].date, '2026-11-26');
    assert.equal(day('2026-11-21').gold, null);
    assert.equal(day('2026-11-21').stack, null);
    assert.equal(day('2026-11-21').source, 'none');
    assert.notEqual(day('2026-11-20').gold, null);
    assert.equal(day('2026-11-26').source, 'live');
    assert.equal(w.history.recordedDays, 3);
    assert.equal(w.history.firstRecorded, '2026-11-20');
    // Today's point is the composition itself.
    assert.equal(day('2026-11-26').netWorth, w.composition.netWorth);
    assert.equal(day('2026-11-26').gold, w.gold!.value);
    assert.equal(findNonFinite(w), null);
  });

  it('without any record only today has a value', () => {
    const w = view(wealthWorld(), 'EGP', emptyDailyStore());
    assert.equal(w.history.recordedDays, 1);
    assert.ok(w.history.days.slice(0, -1).every((d) => d.netWorth === null && d.stack === null));
  });

  it('a day with an account below zero is not stacked (no clamping, no fake zero)', () => {
    const s = { ...wealthWorld(), accounts: [account('a-od', 'EGP', -10_000, { allowNegative: true })], transactions: [], reservationMovements: [] };
    const w = view(s, 'EGP', recordOn(s, '2026-11-24'));
    const d = w.history.days.find((x) => x.date === '2026-11-24')!;
    assert.ok(d.liquid! < 0);
    assert.equal(d.stack, null);
    assert.notEqual(d.netWorth, null);
  });
});

// --- Sections moved from «الإنفاق»: numbers unchanged -------------------------------------------------------------------

describe('moved sections keep their numbers', () => {
  for (const currency of CURRENCIES) {
    it(`runway and by-country are the same selectors' output (${currency})`, () => {
      const s = wealthWorld();
      const w = view(s, currency);
      assert.deepEqual(w.runway, analytics.runway(s, currency, NOW));
      assert.deepEqual(w.byLocation, analytics.moneyMap(s, currency).byLocation);
    });
  }
});

describe('INV-A1: read-only', () => {
  it('a deep-frozen state gives the same view and is unchanged', () => {
    const deepFreeze = <T,>(o: T): T => {
      if (o && typeof o === 'object' && !Object.isFrozen(o)) {
        Object.freeze(o);
        for (const v of Object.values(o)) deepFreeze(v);
      }
      return o;
    };
    const s = wealthWorld();
    const store = recordOn(s, '2026-11-20');
    const before = JSON.stringify(s);
    const frozen = deepFreeze(structuredClone(s));
    assert.deepEqual(JSON.parse(JSON.stringify(view(frozen, 'SAR', structuredClone(store)))), JSON.parse(JSON.stringify(view(s, 'SAR', store))));
    assert.equal(JSON.stringify(s), before);
  });
});

// --- Chart geometry ------------------------------------------------------------------------------------------------------

describe('stackedLayout', () => {
  it('gaps break the areas; a lone day is a bar; nothing is drawn for null days', () => {
    const l = stackedLayout([[10, 5, 0], [12, 5, 1], null, [8, 2, 2], null, [6, 6, 6], [6, 6, 6]], 300, 100);
    assert.ok(l.hasValues);
    assert.equal(l.max, 18);
    assert.equal(l.areas.length, 3);
    assert.ok(l.areas.every((layer) => layer.length === 2)); // two runs of ≥ 2 days
    assert.equal(l.lone.length, 1); // day 3 alone
    assert.equal(l.tops[2], null);
    assert.equal(l.tops[4], null);
    assert.ok(l.areas.flat().every((d) => !d.includes('NaN')));
  });

  it('no stackable day → nothing; a negative layer is never stacked', () => {
    assert.equal(stackedLayout([null, null], 300, 100).hasValues, false);
    assert.equal(stackedLayout([[-5, 10, 0]], 300, 100).hasValues, false);
    assert.equal(stackedLayout([[0, 0, 0], [0, 0, 0]], 300, 100).hasValues, false);
  });

  it('the scale starts at zero: the bottom of the first layer sits on the floor', () => {
    const l = stackedLayout([[10, 0, 0], [10, 0, 0]], 200, 100, 6);
    assert.ok(l.areas[0][0].includes('94.0')); // y(0) = 100 − 6
  });
});

// --- Copy ------------------------------------------------------------------------------------------------------------------

describe('wealth copy', () => {
  it('decision 2: every share names its base', () => {
    assert.equal(ui.shareBaseCaption('owned'), 'النسب من كل اللي تملكه');
    assert.equal(ui.shareBaseCaption('netWorth'), 'النسب من صافي الثروة');
    assert.equal(strip(ui.shareWithBase(640, 'owned')), '64% من كل اللي تملكه');
    assert.equal(strip(ui.shareWithBase(125, 'netWorth')), '12.5% من صافي الثروة');
  });

  it('decision 3: the gold exposure row has its value in the reporting currency next to the grams', () => {
    const w = view(wealthWorld(), 'SAR');
    const g = w.exposure.rows.find((r) => r.key === 'gold')!;
    assert.equal(strip(ui.gramsText(g.grams!)), '10.5 جم');
    assert.equal(g.value, w.gold!.value);
    assert.equal(ui.goldExposureValue(g.value, 'SAR'), formatMoney(w.gold!.value, 'SAR'));
    assert.equal(strip(ui.goldExposureValue(4_440, 'SAR')), 'ر.س 4,440');
  });

  it('grams and freshness', () => {
    assert.equal(strip(ui.gramsText(10.5)), '10.5 جم');
    assert.equal(strip(ui.gramsText(0.1 + 0.2)), '0.3 جم');
    assert.equal(strip(ui.gramsText(1000)), '1,000 جم');
    assert.equal(strip(ui.gramsText(Number.NaN)), '— جم');
    assert.equal(ui.freshnessLine('fx', '2026-11-26T09:00:00.000Z', 'auto', new Date('2026-11-26T12:00:00.000Z')), 'أسعار الصرف: منذ 3 ساعات · تلقائي');
  });

  it('history notes: the gaps line once there is a chart, otherwise when it will appear', () => {
    assert.ok(ui.historyNote(5, '2026-11-01').includes('فاضية'));
    assert.ok(ui.historyNote(1, null).includes('يومين'));
  });

  it('free money below zero is said plainly', () => {
    assert.equal(strip(ui.freeMoneyNote(-250, 'EGP')!), 'المحجوز للصناديق أكتر من اللي في الحسابات بـ ج.م 250.');
    assert.equal(ui.freeMoneyNote(10, 'EGP'), null);
  });
});
