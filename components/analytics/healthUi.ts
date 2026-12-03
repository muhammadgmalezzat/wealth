import { formatDateAr } from '@/components/ui/formatDateAr';
import { formatMoney } from '@/components/ui/formatMoney';
import type { HiddenReason, Indicator, IndicatorId } from '@/store/health';
import { formatMonthLabel, formatPercent } from '@/utils/formatters';

import { pointsPhrase } from './overviewUi';

// Pure UI copy for «المؤشرات» (Phase 5b; no React Native, unit-tested). Egyptian colloquial (D7), Western digits (D8).
// Every line DESCRIBES; nothing says good or bad, and no number is presented as a rule to meet.

export const INDICATOR_TITLES: Record<IndicatorId, string> = {
  savingsRate: 'معدل التحويش',
  liquidityCoverage: 'الفلوس الحرة تكفي كام شهر',
  emergencyCoverage: 'صندوق الطوارئ يكفي كام شهر',
  essentialCoverage: 'الدخل يغطي الأساسيات كام مرة',
  budgetAdherence: 'الالتزام بالخطة',
  cashflowConsistency: 'شهور الفايض والعجز',
  goalProgress: 'الأهداف اللي ماشية في ميعادها',
};

const num = (x: number, digits = 1) => `⁦${(Math.round(x * 10 ** digits) / 10 ** digits).toLocaleString('en-US', { maximumFractionDigits: digits })}⁩`;
const monthsWord = (x: number) => `${num(x)} ${Math.abs(x) === 1 ? 'شهر' : 'شهور'}`;

// The value as it reads on the card; «—» without one.
export function valueText(ind: Indicator): string {
  const v = ind.value.value;
  if (v === null) return '—';
  switch (ind.id) {
    case 'savingsRate':
      return formatPercent(v);
    case 'liquidityCoverage':
    case 'emergencyCoverage':
      return monthsWord(v);
    case 'essentialCoverage':
      return `${num(v)}×`;
    case 'budgetAdherence':
      return `${ind.inputs.kept} من ${ind.inputs.lines} بند (${formatPercent(v)})`;
    case 'cashflowConsistency':
      return `${ind.inputs.surplus} فايض · ${ind.inputs.deficit} عجز من ${ind.inputs.complete}`;
    case 'goalProgress':
      return `${ind.inputs.onTrack} من ${ind.inputs.goals} (${formatPercent(v)})`;
  }
}

// Why the value is missing, in a few words.
export function missingText(ind: Indicator): string {
  const reason = ind.value.reason;
  if (reason === 'no_income') return 'مفيش دخل في الفترة';
  if (reason === 'before_tracking') return 'الفترة قبل بداية التتبع';
  if (reason === 'not_recorded') return 'مفيش تسجيل يومي للتاريخ ده';
  if (ind.id === 'liquidityCoverage' || ind.id === 'emergencyCoverage') return 'محتاج شهر كامل متسجّل على الأقل';
  if (ind.id === 'cashflowConsistency') return 'لسه مفيش شهر كامل';
  return 'مفيش بيانات كفاية';
}

// The change from the previous period, neutral: no arrow colour, no verdict.
export function changeText(ind: Indicator): string {
  const c = ind.change;
  if (c.delta === null) {
    if (c.previous.reason === 'not_recorded') return 'مفيش قيمة محفوظة من قبل للمقارنة';
    if (c.previous.reason === 'no_previous') return 'مفيش فترة قبلها للمقارنة';
    return 'مفيش مقارنة بالفترة اللي فاتت';
  }
  const d = c.delta;
  const sign = d > 0 ? '+' : d < 0 ? '−' : '';
  let amount: string;
  switch (ind.id) {
    case 'savingsRate':
    case 'budgetAdherence':
    case 'goalProgress':
      amount = pointsPhrase(d);
      break;
    case 'liquidityCoverage':
    case 'emergencyCoverage':
      amount = `⁦${sign}${num(Math.abs(d))}⁩ شهر`;
      break;
    case 'essentialCoverage':
      amount = `⁦${sign}${num(Math.abs(d))}×⁩`;
      break;
    case 'cashflowConsistency':
      amount = `⁦${sign}${Math.abs(d)}⁩ شهر فايض`;
      break;
  }
  return Math.abs(d) < 1e-9 ? 'زي الفترة اللي فاتت' : `${amount} عن الفترة اللي فاتت`;
}

// «إزاي اتحسب»: what it measures, the formula, and why it is worth knowing (static), then the data used (dynamic).
export const EXPLAIN: Record<IndicatorId, { measures: string; formula: string; why: string }> = {
  savingsRate: {
    measures: 'قد إيه من دخل الفترة فضل بعد المصروف.',
    formula: '(الدخل − المصروف) ÷ الدخل. السطر التاني: من غير المصاريف اللي اتدفعت من صناديق.',
    why: 'بيوريك نسبة دخلك اللي بتفضل معاك، وتقدر تقارنها بنفسك من فترة للتانية.',
  },
  liquidityCoverage: {
    measures: 'الفلوس الحرة (اللي مش محجوزة لصندوق) تكفي كام شهر من مصروفك المعتاد.',
    formula: 'الفلوس الحرة في آخر الفترة ÷ متوسط مصروف الشهر في آخر 3 شهور كاملة (من غير المصاريف اللي لمرة واحدة).',
    why: 'بيوريك قد إيه عندك فلوس مش متربطة بهدف لو الدخل وقف.',
  },
  emergencyCoverage: {
    measures: 'صندوق (أو صناديق) الطوارئ يكفي كام شهر من مصاريفك الأساسية.',
    formula: 'اللي في صناديق الطوارئ النهارده ÷ متوسط الأساسيات في الشهر (آخر 3 شهور كاملة فيها أساسيات، من غير اللي لمرة واحدة).',
    why: 'نفس الأساس اللي التطبيق بيستخدمه لما يقترح هدف صندوق الطوارئ.',
  },
  essentialCoverage: {
    measures: 'دخل الفترة يغطي مصاريفك الأساسية كام مرة.',
    formula: 'الدخل ÷ مصروف الفئات اللي نوعها «أساسيات» (حسب تصنيف الفئات).',
    why: 'بيفصل الضروري عن الباقي، فتشوف قد إيه من دخلك رايح للأساسيات.',
  },
  budgetAdherence: {
    measures: 'من بنود الخطة في شهور الفترة، كام بند فضل في حدوده.',
    formula: 'البنود اللي المصروف فيها ≤ الحد ÷ كل البنود (الشهر الحالي: لحد النهارده).',
    why: 'بيوريك الخطة ماشية قد إيه مع الصرف الفعلي.',
  },
  cashflowConsistency: {
    measures: 'في آخر 6 شهور، كام شهر كامل الدخل كان أكبر من المصروف وكام شهر العكس.',
    formula: 'عدّ الشهور الكاملة في «التدفق الشهري»: فايض = الصافي أكبر من صفر، عجز = أقل من صفر.',
    why: 'شهر واحد مش بيقول كتير؛ العدد على كذا شهر بيوري النمط.',
  },
  goalProgress: {
    measures: 'من أهدافك اللي ليها ميعاد، كام واحد ماشي يخلص في ميعاده.',
    formula: 'الأهداف اللي وصلت أو تاريخها المتوقّع (بمعدل تحويش آخر 3 شهور) قبل ميعادها ÷ كل الأهداف اللي ليها ميعاد.',
    why: 'بيجمع حالة أهدافك في رقم واحد، وكل هدف بتفاصيله في «الأهداف».',
  },
};

// The data the value was computed from, in words.
export function dataText(ind: Indicator, currency: string): string {
  const m = (x: number | string | null) => (typeof x === 'number' ? formatMoney(x, currency) : '—');
  const i = ind.inputs;
  switch (ind.id) {
    case 'savingsRate':
      return `دخل ${m(i.income)} · مصروف ${m(i.expense)} · الصافي ${m(i.net)}${typeof i.fromFunds === 'number' && i.fromFunds > 0.005 ? ` · منه من صناديق ${m(i.fromFunds)}` : ''}`;
    case 'liquidityCoverage':
      return `فلوس حرة ${m(i.freeMoney)} يوم ${typeof i.date === 'string' ? formatDateAr(i.date) : '—'} · متوسط مصروف ${m(i.averageSpending)} في الشهر${i.months ? ` (${i.months === 1 ? 'شهر' : `${i.months} شهور`}: ${formatMonthLabel(String(i.from))}${i.from !== i.to ? ` – ${formatMonthLabel(String(i.to))}` : ''})` : ''}`;
    case 'emergencyCoverage':
      return `في صناديق الطوارئ ${m(i.saved)} · متوسط الأساسيات ${m(i.averageEssentials)} في الشهر (${i.months} ${i.months === 1 ? 'شهر' : 'شهور'})`;
    case 'essentialCoverage':
      return `دخل ${m(i.income)} · أساسيات ${m(i.essentials)}`;
    case 'budgetAdherence':
      return `${i.kept} من ${i.lines} بند في ${i.months} ${i.months === 1 ? 'شهر' : 'شهور'} فيهم خطة`;
    case 'cashflowConsistency':
      return `${i.complete} شهور كاملة: ${i.surplus} فايض، ${i.deficit} عجز، والباقي متعادل`;
    case 'goalProgress':
      return `${i.onTrack} من ${i.goals} أهداف ليها ميعاد`;
  }
}

// Indicators that can't be shown, and why (said once, under the cards).
export const HIDDEN_TEXT: Record<HiddenReason, string> = {
  no_emergency_fund: 'صندوق الطوارئ مش ظاهر: مفيش صندوق نوعه «طوارئ».',
  no_plans: 'الالتزام بالخطة مش ظاهر: مفيش خطة في شهور الفترة دي.',
  no_goals_with_date: 'الأهداف في ميعادها مش ظاهر: مفيش هدف ليه ميعاد.',
};
