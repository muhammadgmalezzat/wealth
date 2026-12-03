import { formatDateAr } from '@/components/ui/formatDateAr';
import { formatMoney } from '@/components/ui/formatMoney';
import type { InsightItem } from '@/store/insights';
import { formatMonthLabel, formatPercent } from '@/utils/formatters';

import { CLASS_LABELS } from './wealthUi';
import type { AssetClassId } from '@/store/wealth';

// Pure UI copy for the insights (Phase 5b; unit-tested). Each insight: a short headline WITH its numbers, the period it
// is about, a one-line explanation, and an optional neutral action that only opens a screen. Never advice, never an
// automatic action, never a transfer or a reallocation.

export interface InsightNames {
  category: (id: string) => string;
  account: (id: string) => string;
}

export interface InsightCopy {
  headline: string;
  explanation: string;
  // A label for the target, or null (the card still opens its target).
  action: string | null;
}

const pct = (x: number) => formatPercent(Math.abs(x));
const range = (from: string, to: string) => (from === to ? formatDateAr(from) : `${formatDateAr(from)} – ${formatDateAr(to)}`);

export function periodText(item: Pick<InsightItem, 'range'>): string {
  return range(item.range.from, item.range.to);
}

export function insightCopy(item: InsightItem, names: InsightNames): InsightCopy {
  const n = item.numbers;
  const c = item.currency;
  const m = (k: string) => formatMoney(Number(n[k]), c);
  switch (item.id) {
    case 'cashflow_warning':
      return {
        headline: `${formatMonthLabel(String(n.month))}: صرفت ${m('expense')} ودخلك ${m('income')} (عجز ${formatMoney(-Number(n.net), c)})`,
        explanation: `آخر شهر كامل في «التدفق الشهري». في آخر ${n.completeMonths} شهور كاملة: ${n.deficitMonths} فيهم عجز.`,
        action: 'شوف التدفق الشهري',
      };
    case 'budget_overrun':
      return {
        headline: `«${names.category(String(n.topCategoryId))}» عدّى حده: ${m('topSpent')} من ${m('topLimit')}`,
        explanation: Number(n.lines) > 1 ? `${n.lines} بنود في خطة الشهر ده عدّت حدودها بإجمالي ${m('over')}.` : `الزيادة عن الخطة ${m('topOver')}.`,
        action: 'افتح الخطة',
      };
    case 'liquidity_drop':
      return {
        headline: `السيولة قلّت ${pct(Number(n.pct))}: من ${m('previous')} لـ ${m('current')}`,
        explanation: 'كل اللي في حساباتك (المحجوز + الحر)، من التسجيل اليومي في آخر الفترة اللي فاتت لآخر الفترة دي. الحجز لصندوق مش بيغيّرها.',
        action: 'شوف الثروة',
      };
    case 'goal_delay':
      return n.reason === 'late'
        ? {
            headline: `«${n.name}» هيخلص ${formatMonthLabel(String(n.projectedDate).slice(0, 7))}، بعد ميعاده ${formatDateAr(String(n.dueDate))}`,
            explanation: `بمعدل تحويش آخر 3 شهور (${formatMoney(Number(n.pace), c)} في الشهر).`,
            action: 'افتح الصندوق',
          }
        : {
            headline: `«${n.name}» متأخر عن المطلوب الشهر ده`,
            explanation: 'اللي اتحوّش فيه الشهر ده أقل من المطلوب عشان يخلص في ميعاده.',
            action: 'افتح الصندوق',
          };
    case 'emergency_coverage':
      return {
        headline: `صندوق الطوارئ فيه ${m('saved')}: أقل من شهر أساسيات (${m('averageEssentials')})`,
        explanation: `يغطي حوالي ${formatPercent(Number(n.months))} من شهر، على متوسط آخر ${n.observedMonths} شهور فيها أساسيات.`,
        action: 'شوف المؤشرات',
      };
    case 'spending_trend':
      return {
        headline: `المصروف ${Number(n.delta) > 0 ? 'زاد' : 'قلّ'} ${pct(Number(n.pct))}: ${m('current')} بدل ${m('previous')}`,
        explanation: n.aligned === 'yes' ? `مقارنة بنفس عدد الأيام من الفترة اللي فاتت (${range(String(n.previousFrom), String(n.previousTo))}).` : `مقارنة بالفترة اللي فاتت (${range(String(n.previousFrom), String(n.previousTo))}).`,
        action: 'شوف الإنفاق',
      };
    case 'category_increase':
      return {
        headline: `«${names.category(String(n.categoryId))}» زادت ${pct(Number(n.pct))}: ${m('current')} بدل ${m('previous')}`,
        explanation: `الزيادة ${m('delta')}، يعني ${formatPercent(Number(n.delta) / Number(n.total))} من مصروف الفترة.`,
        action: 'شوف المعاملات',
      };
    case 'savings_change':
      return {
        headline: `معدل تحويشك ${formatPercent(Number(n.rate))}، ${Number(n.gap) > 0 ? 'أعلى' : 'أقل'} من متوسطك ${formatPercent(Number(n.average))}`,
        explanation: `متوسطك من ${n.months} شهور فيها دخل من بداية التتبع.`,
        action: null,
      };
    case 'recurring_change':
      return {
        headline: `«${names.category(String(n.categoryId))}» المتكرر بقى ${m('latest')} بدل ${m('previous')} (${Number(n.delta) > 0 ? '+' : '−'}${pct(Number(n.pct))})`,
        explanation: `آخر مرتين اتسجّلوا: ${formatDateAr(String(n.previousDate))} و${formatDateAr(String(n.latestDate))}.`,
        action: 'شوف المتكرر',
      };
    case 'asset_concentration': {
      const share = formatPercent(Number(n.tenths) / 1000);
      return {
        headline: n.kind === 'class' ? `${share} من كل اللي تملكه ${CLASS_LABELS[n.id as AssetClassId]}` : `حساب «${names.account(String(n.id))}» فيه ${share} من كل اللي تملكه`,
        explanation: `من كل اللي تملكه (${m('grossAssets')}) النهارده، زي ما في «الثروة».`,
        action: 'شوف الثروة',
      };
    }
    case 'one_time':
      return {
        headline: `صرفت ${m('oneTime')} في مصاريف لمرة واحدة (${formatPercent(Number(n.share))} من المصروف)`,
        explanation: `من مصروف الفترة ${m('total')}.`,
        action: 'شوف المعاملات',
      };
    case 'net_worth_milestone':
      return {
        headline: `صافي ثروتك عدّى ${m('milestone')}: بقى ${m('current')}`,
        explanation: `كان ${m('from')} يوم ${formatDateAr(String(n.fromDate))} (أول تسجيل في الفترة).`,
        action: null,
      };
  }
}
