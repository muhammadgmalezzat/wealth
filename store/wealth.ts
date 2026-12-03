import { convertCurrency } from '@/utils/currency';
import { toDateKey } from '@/utils/dates';
import { roundIn, sumIn } from '@/utils/money';
import { rateBetween } from '@/utils/rates';
import { moneyMap, runway, type MoneyMap, type Runway } from './analytics';
import type { DailySnapshotStore } from './dailySnapshots';
import { netWorthDailySeries, pointValues } from './history';
import { createMemoCache, memoOn } from './memo';
import type { AnalyticsPeriod } from './periods';
import { accountBalance, accountValue, goldPricePerGram, holdingCost, holdingValue, liabilityRemaining, openReceivablesValue } from './selectors';
import { largestRemainder } from './shares';
import type { CurrencyCode, FinanceState, GoldKarat } from './types';

// «الثروة» (Phase 4): where the wealth sits today, its currencies, accounts and gold, and how it moved over the chosen
// period from the daily snapshots. Composition only: every current figure is the live selectors' per-item valuation
// (accountValue, holdingValue, liabilityRemaining → rounded to the reporting currency before summing, INV-7), so the
// totals are exactly the Overview's net worth and the Assets screen's figures. The history comes from the daily
// snapshots only (netWorthDailySeries): a day without a record is a gap, never a zero or a guess. Pure and memoized.
// No UI strings.

type State = FinanceState;
const EPSILON = 0.005;

// Concentration note: one account or asset class holding at least this share of the assets (tenths of a percent).
// Only the trigger of a neutral, informational line; it is never shown as a rule or a limit.
export const CONCENTRATION_NOTE_TENTHS = 500;

export type AssetClassId = 'bank' | 'cash' | 'wallet' | 'gold' | 'currencyHoldings';
const CLASS_ORDER: AssetClassId[] = ['bank', 'cash', 'wallet', 'gold', 'currencyHoldings'];

export interface AssetClassRow {
  id: AssetClassId;
  value: number;
  // Share of the assets (grossAssets) in tenths of a percent; the rows add up to exactly 1000.
  tenths: number;
  // How many accounts / holdings make it up.
  count: number;
}

export interface WealthComposition {
  // Classes holding something (value > 0), largest first. Accounts below zero are never in a class: they are shown
  // apart (`overdrawn`), so every slice of the donut is a real, positive amount.
  classes: AssetClassRow[];
  // Σ classes: everything you own (accounts above zero + gold + currency holdings).
  grossAssets: number;
  // Accounts below zero (an overdraft), as a positive amount; null when none.
  overdrawn: { value: number; count: number } | null;
  // = grossAssets − overdrawn = the Assets screen's «إجمالي الأصول».
  totalAssets: number;
  // null = no liability is recorded (never shown as 0); otherwise what is still owed.
  liabilities: { value: number; count: number } | null;
  // = totalAssets − liabilities = the Overview's net worth today.
  netWorth: number;
}

export interface Liquidity {
  // Accounts (archived included, signed) = the Overview's «السيولة».
  liquid: number;
  // Gold + currency holdings.
  nonLiquid: number;
  // liquid's share of everything owned (tenths); null when there is an account below zero (liquid + nonLiquid would
  // then not be "everything owned"), when either part is negative, or both are zero. nonLiquid's is 1000 − this.
  liquidTenths: number | null;
  // Inside the liquid money: reserved for funds (incl. unresolved legacy) and free money = liquid − reserved (decision
  // 7, defined once in valuePosition), the Overview's own figures, so the two tabs show identical numbers and the three
  // always reconcile exactly (free is signed: negative when more is reserved than there is). null when today's
  // position can't give them.
  reserved: number | null;
  free: number | null;
}

export interface ExposureRow {
  // A currency, or 'gold' (priced in EGP, but its value follows the gold price, so it is its own exposure).
  key: CurrencyCode | 'gold';
  // Net native amount in that currency: accounts + currency holdings − liabilities; null for gold.
  native: number | null;
  parts: { accounts: number; holdings: number; liabilities: number } | null;
  // Gold only: total grams.
  grams: number | null;
  // In the reporting currency at today's rates (Σ of the items, each rounded first).
  value: number;
  // Share of net worth (tenths); null for every row when shares can't be shown (see `sharesShown`).
  tenths: number | null;
  // 1 unit of this currency in the reporting currency at today's rates; null for the reporting currency and gold.
  rate: number | null;
}

export interface CurrencyExposure {
  rows: ExposureRow[];
  // Shares of net worth only make sense when net worth is positive and no row is negative.
  sharesShown: boolean;
  noShareReason: 'net_worth_not_positive' | 'negative_row' | null;
  // When today's rates were last updated (ISO).
  ratesUpdatedAt: string;
}

export interface AccountRow {
  id: string;
  currency: CurrencyCode;
  native: number;
  value: number;
  // Share of the assets (grossAssets), tenths; null for an account below zero.
  tenths: number | null;
  archived: boolean;
}

export interface AccountDistribution {
  // Accounts above zero, largest first.
  rows: AccountRow[];
  // Accounts below zero, most negative first.
  overdrawn: AccountRow[];
  // Accounts holding nothing (not listed).
  emptyCount: number;
}

export type ConcentrationNote = { kind: 'class'; id: AssetClassId; tenths: number } | { kind: 'account'; id: string; tenths: number };

export interface GoldCost {
  // The holdings that have a purchase cost recorded (> 0), and only those.
  grams: number;
  cost: number;
  // Their value today, and value − cost.
  value: number;
  pnl: number;
  // cost ÷ grams, reporting currency (at each purchase's own rates).
  avgCostPerGram: number;
}

export interface GoldKaratRow {
  karat: GoldKarat;
  grams: number;
  value: number;
  // Today's price of one gram of this karat, in the reporting currency.
  pricePerGram: number;
  costed: GoldCost | null;
  // Grams of this karat with no purchase cost recorded.
  uncostedGrams: number;
}

export interface GoldAnalytics {
  grams: number;
  value: number;
  rows: GoldKaratRow[];
  // Across every karat (only the holdings with a cost); null when no holding has one.
  costed: GoldCost | null;
  uncostedGrams: number;
  uncostedCount: number;
  // The prices behind the value.
  prices: { updatedAt: string; localPremiumPct: number };
  // Gold ÷ net worth (0..1); null when net worth isn't positive.
  shareOfNetWorth: number | null;
}

export interface WealthDay {
  date: string;
  // null = no record that day (a gap).
  liquid: number | null;
  gold: number | null;
  currencies: number | null;
  liabilities: number | null;
  netWorth: number | null;
  // The three asset layers for the stacked chart, or null when the day can't be stacked honestly (a gap, or a
  // negative layer: an account below zero that day).
  stack: [number, number, number] | null;
  source: 'daily' | 'live' | 'none';
  // D3: the snapshot saw other balances than the ledger now says for that day («اتعدّل بعد التسجيل»).
  ledgerDiverged: boolean;
}

export interface WealthView {
  // Today: every current figure is as of today, whatever the period says.
  asOf: string;
  composition: WealthComposition;
  liquidity: Liquidity;
  // «فلوس ليّا غير محصّلة»: informational, NEVER part of any figure above; null when there are none.
  openReceivables: number | null;
  exposure: CurrencyExposure;
  accounts: AccountDistribution;
  concentration: ConcentrationNote[];
  gold: GoldAnalytics | null;
  // The chosen period, day by day (to capped at today), from the daily snapshots.
  history: { from: string; to: string; days: WealthDay[]; recordedDays: number; firstRecorded: string | null };
  // The sections moved from «الإنفاق», on their own selectors (numbers unchanged).
  runway: Runway;
  byLocation: MoneyMap['byLocation'];
}

export interface WealthInput {
  period: AnalyticsPeriod;
  currency: CurrencyCode;
  now: Date;
  dailyStore: DailySnapshotStore | null;
}

const cache = createMemoCache<WealthView>();
const EMPTY_REF = {};

export function wealthView(state: State, input: WealthInput): WealthView {
  const today = toDateKey(input.now);
  return memoOn(
    cache,
    [
      state.transactions,
      state.accounts,
      state.holdings,
      state.liabilities,
      state.reservationMovements,
      state.unresolvedMovements,
      state.rateSnapshots,
      state.settings,
      state.funds,
      state.receivables,
      state.categories,
      input.dailyStore ?? EMPTY_REF,
    ],
    JSON.stringify([input.period.from, input.period.to, input.currency, today]),
    () => compute(state, input)
  );
}

const byValueDesc = <T extends { value: number }>(a: T, b: T) => b.value - a.value;

function compute(state: State, input: WealthInput): WealthView {
  const { currency, now, dailyStore, period } = input;
  const today = toDateKey(now);
  const rates = state.settings.rates;

  // --- Items, each valued once (the same functions as the Assets screen and the Overview) -----------------------------
  const accounts = state.accounts.map((a) => ({ account: a, native: accountBalance(state, a.id), value: accountValue(state, a, currency) }));
  const holdings = state.holdings.map((h) => ({ holding: h, value: holdingValue(state, h, currency) }));
  const liabilities = state.liabilities.map((l) => {
    const remaining = liabilityRemaining(state, l);
    return { liability: l, remaining, value: roundIn(convertCurrency(remaining, l.currency, currency, rates), currency) };
  });

  // --- Composition ------------------------------------------------------------------------------------------------------
  const positive = accounts.filter((a) => a.value > EPSILON);
  const negative = accounts.filter((a) => a.value < -EPSILON);
  const classItems = new Map<AssetClassId, number[]>();
  const push = (id: AssetClassId, value: number) => classItems.set(id, [...(classItems.get(id) ?? []), value]);
  for (const a of positive) push(a.account.type, a.value);
  for (const h of holdings) if (h.value > EPSILON) push(h.holding.type === 'gold' ? 'gold' : 'currencyHoldings', h.value);
  const classValues = CLASS_ORDER.filter((id) => classItems.has(id)).map((id) => ({ id, value: sumIn(classItems.get(id)!, currency), count: classItems.get(id)!.length }));
  classValues.sort((a, b) => b.value - a.value || CLASS_ORDER.indexOf(a.id) - CLASS_ORDER.indexOf(b.id));
  const classTenths = largestRemainder(classValues.map((c) => c.value));
  const classes: AssetClassRow[] = classValues.map((c, i) => ({ ...c, tenths: classTenths[i] }));
  const grossAssets = sumIn(classes.map((c) => c.value), currency);
  const overdrawnValue = sumIn(negative.map((a) => -a.value), currency);
  const totalAssets = sumIn([...accounts.map((a) => a.value), ...holdings.map((h) => h.value)], currency);
  const liabilitiesValue = sumIn(liabilities.map((l) => l.value), currency);
  const netWorth = sumIn([totalAssets, -liabilitiesValue], currency);
  const composition: WealthComposition = {
    classes,
    grossAssets,
    overdrawn: negative.length > 0 ? { value: overdrawnValue, count: negative.length } : null,
    totalAssets,
    liabilities: state.liabilities.length > 0 ? { value: liabilitiesValue, count: state.liabilities.length } : null,
    netWorth,
  };

  // --- Liquid vs not; reserved vs free inside the liquid money (the Overview's own figures) -------------------------
  const liquid = sumIn(accounts.map((a) => a.value), currency);
  const nonLiquid = sumIn(holdings.map((h) => h.value), currency);
  const live = pointValues(state, dailyStore, today, currency, now).metrics;
  const liquidity: Liquidity = {
    liquid,
    nonLiquid,
    liquidTenths:
      negative.length === 0 && liquid >= 0 && nonLiquid >= 0 && liquid + nonLiquid > EPSILON ? largestRemainder([liquid, nonLiquid])[0] : null,
    reserved: live.reserved.value,
    free: live.freeMoney.value,
  };

  // --- Currency exposure ------------------------------------------------------------------------------------------------
  type Bucket = { accounts: number[]; holdings: number[]; liabilities: number[]; values: number[] };
  const byCurrency = new Map<CurrencyCode, Bucket>();
  const bucket = (c: CurrencyCode) => {
    if (!byCurrency.has(c)) byCurrency.set(c, { accounts: [], holdings: [], liabilities: [], values: [] });
    return byCurrency.get(c)!;
  };
  for (const a of accounts) {
    const b = bucket(a.account.currency);
    b.accounts.push(a.native);
    b.values.push(a.value);
  }
  for (const h of holdings) {
    if (h.holding.type !== 'currency') continue;
    const b = bucket(h.holding.currency);
    b.holdings.push(h.holding.quantity);
    b.values.push(h.value);
  }
  for (const l of liabilities) {
    const b = bucket(l.liability.currency);
    b.liabilities.push(l.remaining);
    b.values.push(-l.value);
  }
  const goldHoldings = holdings.filter((h) => h.holding.type === 'gold');
  const goldValue = sumIn(goldHoldings.map((h) => h.value), currency);
  const goldGrams = goldHoldings.reduce((g, h) => g + (h.holding.type === 'gold' ? h.holding.weightGrams : 0), 0);
  const exposureRows: Omit<ExposureRow, 'tenths'>[] = [...byCurrency.entries()]
    .map(([c, b]) => {
      const parts = { accounts: sumIn(b.accounts, c), holdings: sumIn(b.holdings, c), liabilities: sumIn(b.liabilities, c) };
      return { key: c, native: sumIn([parts.accounts, parts.holdings, -parts.liabilities], c), parts, grams: null, value: sumIn(b.values, currency), rate: c === currency ? null : rateBetween(c, currency, rates) };
    })
    .filter((r) => Math.abs(r.native) >= EPSILON || Math.abs(r.value) >= EPSILON);
  if (goldHoldings.length > 0) exposureRows.push({ key: 'gold', native: null, parts: null, grams: goldGrams, value: goldValue, rate: null });
  exposureRows.sort(byValueDesc);
  const noShareReason: CurrencyExposure['noShareReason'] = !(netWorth > EPSILON) ? 'net_worth_not_positive' : exposureRows.some((r) => r.value < 0) ? 'negative_row' : null;
  const exposureTenths = noShareReason === null ? largestRemainder(exposureRows.map((r) => r.value)) : null;
  const exposure: CurrencyExposure = {
    rows: exposureRows.map((r, i) => ({ ...r, tenths: exposureTenths ? exposureTenths[i] : null })),
    sharesShown: noShareReason === null,
    noShareReason,
    ratesUpdatedAt: rates.updatedAt,
  };

  // --- Accounts: ranked, shares of the assets (the same base as the classes) -----------------------------------------
  // The tenths are computed over every positive asset item (accounts + holdings), so an account's share and a class's
  // share read on the same scale and together add up to 1000.
  const holdingItems = holdings.filter((h) => h.value > EPSILON);
  const assetTenths = largestRemainder([...positive.map((a) => a.value), ...holdingItems.map((h) => h.value)]);
  const accountRow = (a: (typeof accounts)[number], tenths: number | null): AccountRow => ({
    id: a.account.id,
    currency: a.account.currency,
    native: a.native,
    value: a.value,
    tenths,
    archived: !!a.account.archived,
  });
  const ranked = positive.map((a, i) => accountRow(a, assetTenths[i])).sort((a, b) => b.value - a.value || (a.id < b.id ? -1 : 1));
  const distribution: AccountDistribution = {
    rows: ranked,
    overdrawn: negative.map((a) => accountRow(a, null)).sort((a, b) => a.value - b.value),
    emptyCount: accounts.length - positive.length - negative.length,
  };

  // --- Concentration (informational) ---------------------------------------------------------------------------------
  const concentration: ConcentrationNote[] = [];
  if (classes.length >= 2 && classes[0].tenths >= CONCENTRATION_NOTE_TENTHS) concentration.push({ kind: 'class', id: classes[0].id, tenths: classes[0].tenths });
  if (positive.length + holdingItems.length >= 2 && ranked[0] && ranked[0].tenths! >= CONCENTRATION_NOTE_TENTHS) {
    concentration.push({ kind: 'account', id: ranked[0].id, tenths: ranked[0].tenths! });
  }

  // --- Gold ------------------------------------------------------------------------------------------------------------
  const gold = goldHoldings.length > 0 ? goldAnalytics(state, goldHoldings, currency, goldValue, goldGrams, netWorth) : null;

  // --- The period, day by day (daily snapshots only) ----------------------------------------------------------------------
  const series = netWorthDailySeries(state, dailyStore, { from: period.from, to: period.to }, currency, now);
  const days: WealthDay[] = series.map((p) => {
    const m = p.metrics;
    const layer = m ? [m.liquid, m.goldValue, m.currencyHoldings] : null;
    const stackable = layer !== null && layer.every((v) => v !== null && v >= 0);
    return {
      date: p.date,
      liquid: m?.liquid ?? null,
      gold: m?.goldValue ?? null,
      currencies: m?.currencyHoldings ?? null,
      liabilities: m?.liabilities ?? null,
      netWorth: p.value,
      stack: stackable ? (layer as [number, number, number]) : null,
      source: p.source,
      ledgerDiverged: p.ledgerDiverged,
    };
  });
  const recorded = days.filter((d) => d.netWorth !== null);

  const map = moneyMap(state, currency);
  return {
    asOf: today,
    composition,
    liquidity,
    openReceivables: (() => {
      const owed = openReceivablesValue(state, currency);
      return Math.abs(owed) >= EPSILON ? owed : null;
    })(),
    exposure,
    accounts: distribution,
    concentration,
    gold,
    history: { from: days[0]?.date ?? period.from, to: days[days.length - 1]?.date ?? period.to, days, recordedDays: recorded.length, firstRecorded: dailyStore?.days[0]?.d ?? null },
    runway: runway(state, currency, now),
    byLocation: map.byLocation,
  };
}

// A purchase cost counts as recorded when it is above zero (the add-asset form stores an empty cost as 0).
export const hasRecordedCost = (holding: { purchaseCost: { amount: number } }): boolean => holding.purchaseCost.amount > EPSILON;

function costOf(state: State, items: { holding: FinanceState['holdings'][number]; value: number }[], currency: CurrencyCode): GoldCost | null {
  const costed = items.filter((i) => hasRecordedCost(i.holding));
  if (costed.length === 0) return null;
  const grams = costed.reduce((g, i) => g + (i.holding.type === 'gold' ? i.holding.weightGrams : 0), 0);
  const cost = sumIn(costed.map((i) => holdingCost(state, i.holding, currency)), currency);
  const value = sumIn(costed.map((i) => i.value), currency);
  return { grams, cost, value, pnl: roundIn(value - cost, currency), avgCostPerGram: grams > 0 ? roundIn(cost / grams, currency) : 0 };
}

function goldAnalytics(
  state: State,
  items: { holding: FinanceState['holdings'][number]; value: number }[],
  currency: CurrencyCode,
  value: number,
  grams: number,
  netWorth: number
): GoldAnalytics {
  const rows: GoldKaratRow[] = ([24, 21, 18] as GoldKarat[])
    .map((karat) => {
      const inKarat = items.filter((i) => i.holding.type === 'gold' && i.holding.karat === karat);
      if (inKarat.length === 0) return null;
      const g = inKarat.reduce((s, i) => s + (i.holding.type === 'gold' ? i.holding.weightGrams : 0), 0);
      const costed = costOf(state, inKarat, currency);
      return {
        karat,
        grams: g,
        value: sumIn(inKarat.map((i) => i.value), currency),
        pricePerGram: roundIn(convertCurrency(goldPricePerGram(state.settings, karat), 'EGP', currency, state.settings.rates), currency),
        costed,
        uncostedGrams: inKarat.filter((i) => !hasRecordedCost(i.holding)).reduce((s, i) => s + (i.holding.type === 'gold' ? i.holding.weightGrams : 0), 0),
      };
    })
    .filter((r): r is GoldKaratRow => r !== null);
  const costed = costOf(state, items, currency);
  const uncosted = items.filter((i) => !hasRecordedCost(i.holding));
  return {
    grams,
    value,
    rows,
    costed,
    uncostedGrams: uncosted.reduce((s, i) => s + (i.holding.type === 'gold' ? i.holding.weightGrams : 0), 0),
    uncostedCount: uncosted.length,
    prices: { updatedAt: state.settings.goldPriceUpdatedAt, localPremiumPct: state.settings.localPremiumPct ?? 0 },
    shareOfNetWorth: netWorth > EPSILON ? value / netWorth : null,
  };
}
