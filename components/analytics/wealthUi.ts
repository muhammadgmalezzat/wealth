import { formatDateAr } from '@/components/ui/formatDateAr';
import { formatMoney } from '@/components/ui/formatMoney';
import type { ColorToken } from '@/constants/theme';
import type { AssetClassId, ConcentrationNote, CurrencyExposure, GoldAnalytics, WealthComposition } from '@/store/wealth';
import { currencySymbol, formatPercent, timeAgoPhrase } from '@/utils/formatters';

import { shareText } from './overviewUi';

// Pure UI copy for «الثروة» (Phase 4; no React Native, unit-tested). Egyptian colloquial like the rest of the app
// (D7); Western digits in amounts, shares and weights, dates as formatDateAr gives them (D8). Neutral wording: these
// lines describe, they never advise.

export const CLASS_LABELS: Record<AssetClassId, string> = {
  bank: 'حسابات بنكية',
  cash: 'كاش',
  wallet: 'محافظ',
  gold: 'ذهب',
  currencyHoldings: 'عملات أجنبية',
};

// Gold is gold-coloured only; liquid money in the emerald / sky family; never red for an ordinary amount.
export const CLASS_COLORS: Record<AssetClassId, ColorToken> = {
  bank: 'primary',
  cash: 'chartSky',
  wallet: 'chartViolet',
  gold: 'gold',
  currencyHoldings: 'chartRose',
};

// The stacked "over time" layers, bottom first: liquid, gold, currency holdings.
export const LAYER_LABELS = ['سيولة', 'ذهب', 'عملات أجنبية'] as const;
export const LAYER_COLORS: ColorToken[] = ['primary', 'gold', 'chartRose'];

// Liquid vs not, reserved vs free (the reserved colour is the Overview's).
export const LIQUID_COLOR: ColorToken = 'primary';
export const NON_LIQUID_COLOR: ColorToken = 'chartViolet';
export const FREE_COLOR: ColorToken = 'chartSky';

// "12.5 جم" · "0.25 جم" · "1,000 جم": up to 3 decimals, no trailing zeros, never NaN.
export function gramsText(grams: number): string {
  if (!Number.isFinite(grams)) return '— جم';
  const rounded = Math.round(grams * 1000) / 1000;
  return `⁦${rounded.toLocaleString('en-US', { maximumFractionDigits: 3 })}⁩ جم`;
}

// «1 ر.س = ج.م 12.5»: how much one unit is worth in the reporting currency (4 significant digits at most).
export function rateText(code: string, rate: number, reporting: string): string {
  const shown = Number(rate.toPrecision(4)).toLocaleString('en-US', { maximumFractionDigits: 6 });
  return `⁦${currencySymbol(code)} 1⁩ = ⁦${currencySymbol(reporting)} ${shown}⁩`;
}

// «أسعار الصرف: منذ 3 ساعات · تلقائي».
export function freshnessLine(what: 'fx' | 'gold', updatedAt: string, source: 'auto' | 'manual', now: Date = new Date()): string {
  return `${what === 'fx' ? 'أسعار الصرف' : 'أسعار الذهب'}: ${timeAgoPhrase(updatedAt, now)} · ${source === 'auto' ? 'تلقائي' : 'يدوي'}`;
}

// The reconciliation lines under the composition (each a label and an amount, or a statement).
export interface CompositionLine {
  label: string;
  // null: a statement without an amount («مش متسجّلة»).
  amount: number | null;
  sign: '' | '−' | '=';
  note?: string;
}

export function compositionLines(c: WealthComposition): CompositionLine[] {
  const lines: CompositionLine[] = [{ label: 'كل اللي تملكه', amount: c.grossAssets, sign: '' }];
  if (c.overdrawn) lines.push({ label: c.overdrawn.count === 1 ? 'حساب بالسالب' : `حسابات بالسالب (${c.overdrawn.count})`, amount: c.overdrawn.value, sign: '−' });
  if (c.liabilities) lines.push({ label: 'الالتزامات', amount: c.liabilities.value, sign: '−' });
  else lines.push({ label: 'الالتزامات', amount: null, sign: '', note: 'مش متسجّلة' });
  lines.push({ label: 'صافي الثروة', amount: c.netWorth, sign: '=' });
  return lines;
}

export const receivablesLine = (amount: number, currency: string): string =>
  `فلوس ليّا غير محصّلة: ${formatMoney(amount, currency)} (مش داخلة في صافي الثروة)`;

// Every share on «الثروة» says what it is a share OF: everything owned (composition, liquid split, accounts) or net
// worth (currencies, gold's share). A block of shares carries `shareBaseCaption` above its rows; a share standing alone
// carries its base inline (`shareWithBase`).
export const SHARE_BASES = { owned: 'من كل اللي تملكه', netWorth: 'من صافي الثروة' } as const;
export type ShareBase = keyof typeof SHARE_BASES;
export const shareBaseCaption = (base: ShareBase): string => `النسب ${SHARE_BASES[base]}`;
export const shareWithBase = (tenths: number, base: ShareBase): string => `${shareText(tenths)} ${SHARE_BASES[base]}`;

// A neutral line about where most of the assets sit. Never advice, never a limit.
export function concentrationText(note: ConcentrationNote, accountName: (id: string) => string): string {
  if (note.kind === 'class') return `${shareWithBase(note.tenths, 'owned')} ${CLASS_LABELS[note.id]}.`;
  return `حساب «${accountName(note.id)}» لوحده فيه ${shareWithBase(note.tenths, 'owned')}.`;
}

// The gold row of the currency exposure: the weight, and next to it its value in the reporting currency.
export const goldExposureValue = (value: number, currency: string): string => formatMoney(value, currency);

export function exposureNote(reason: CurrencyExposure['noShareReason']): string | null {
  if (reason === 'net_worth_not_positive') return 'صافي الثروة مش أكبر من صفر، فنسبة كل عملة منه مش محسوبة.';
  if (reason === 'negative_row') return 'فيه عملة الالتزامات فيها أكبر من اللي معاك منها، فنسبة كل عملة من صافي الثروة مش محسوبة.';
  return null;
}

// Native parts of a currency, e.g. «في الحسابات ر.س 2,000 · عملات ر.س 500 · التزامات ر.س 300».
export function exposureParts(parts: { accounts: number; holdings: number; liabilities: number }, code: string): string {
  const out: string[] = [];
  if (Math.abs(parts.accounts) >= 0.005) out.push(`في الحسابات ${formatMoney(parts.accounts, code)}`);
  if (Math.abs(parts.holdings) >= 0.005) out.push(`عملات ${formatMoney(parts.holdings, code)}`);
  if (Math.abs(parts.liabilities) >= 0.005) out.push(`التزامات ${formatMoney(parts.liabilities, code)}`);
  return out.join(' · ');
}

// The free money line inside the liquid money: negative = more is reserved than there is (said, never hidden).
export function freeMoneyNote(free: number | null, currency: string): string | null {
  if (free === null) return 'الفلوس الحرة مش محسوبة النهارده.';
  if (free < -0.005) return `المحجوز للصناديق أكتر من اللي في الحسابات بـ ${formatMoney(-free, currency)}.`;
  return null;
}

// --- Gold --------------------------------------------------------------------------------------------------------------

export const NO_COST = 'التكلفة مش متسجلة';
export const REALIZED_NOTE = 'المكسب أو الخسارة من بيع ذهب مش محسوبين: التطبيق لسه مفيهوش عملية بيع ذهب.';

// What the cost lines cover when only some gold has a recorded cost.
export function partialCostNote(gold: Pick<GoldAnalytics, 'costed' | 'grams' | 'uncostedGrams'>): string | null {
  if (!gold.costed || gold.uncostedGrams <= 0) return null;
  return `التكلفة متسجلة لـ ${gramsText(gold.costed.grams)} من ${gramsText(gold.grams)} بس؛ الفرق محسوب عليهم بس.`;
}

export const goldShareText = (share: number | null): string => (share === null ? '—' : formatPercent(share));

export function goldPricesLine(rows: GoldAnalytics['rows'], currency: string): string {
  return rows.map((r) => `${r.karat}: ${formatMoney(r.pricePerGram, currency)}`).join(' · ');
}

// --- History -----------------------------------------------------------------------------------------------------------

export const MIN_CHART_DAYS = 2;

// Why a chart over time isn't drawn yet, or what its gaps mean.
export function historyNote(recordedDays: number, firstRecorded: string | null): string {
  if (recordedDays >= MIN_CHART_DAYS) return 'الأيام اللي مفيهاش تسجيل فاضية في الرسم، ومش بتتحسب ولا بتتقدّر.';
  return firstRecorded
    ? `التطبيق بيسجّل وضعك كل يوم من ${formatDateAr(firstRecorded)}، والرسم هيظهر لما يبقى فيه يومين متسجّلين في الفترة دي على الأقل.`
    : 'التطبيق بيسجّل وضعك كل يوم من دلوقتي، والرسم هيظهر لما يبقى فيه يومين متسجّلين على الأقل.';
}

export const DIVERGED = 'اتعدّل بعد التسجيل';
