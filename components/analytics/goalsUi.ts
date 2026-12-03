import { formatDateAr } from '@/components/ui/formatDateAr';
import { formatMoney } from '@/components/ui/formatMoney';
import type { ColorToken } from '@/constants/theme';
import type { ClosedFund, FundFlows, GoalCard, NativeAmount } from '@/store/goals';
import type { Fund } from '@/store/types';

import { projectionPhrase } from './analyticsUi';

// Pure UI copy for «الأهداف» (Phase 5a; no React Native, unit-tested). Egyptian colloquial (D7), Western digits in
// amounts (D8). Neutral: describes, never advises.

export const FUND_TYPE_LABELS: Record<Fund['type'], string> = { goal: 'هدف', emergency: 'طوارئ', sinking: 'مصاريف دورية' };

// Contributions emerald (money put aside); spending sky (as everywhere); released muted; reserved the darker emerald.
export const CONTRIBUTION_COLOR: ColorToken = 'primary';
export const SPENT_COLOR: ColorToken = 'chartSky';
export const RELEASED_COLOR: ColorToken = 'textMuted';

// Native amounts side by side: «ج.م 3,000 + ر.س 200».
export const nativeList = (items: NativeAmount[]): string => items.map((n) => formatMoney(n.amount, n.currency)).join(' + ');

// The estimated date, or why there is none. The wording of a projected / completed fund is the old card's.
export function estimateText(card: Pick<GoalCard, 'estimate' | 'projection'>): string {
  const { kind, paceMonths } = card.estimate;
  if (kind === 'completed' || kind === 'projected') {
    const base = projectionPhrase(card.projection);
    return kind === 'projected' && paceMonths === 0 ? `${base} (على تحويش الشهر ده بس)` : base;
  }
  if (kind === 'no_saving') return 'لسه مفيش تحويش في الصندوق ده، فمفيش تاريخ متوقّع.';
  return 'مفيش تحويش صافي في آخر 3 شهور (اللي اتحوّش اترجّع)، فمفيش تاريخ متوقّع.';
}

// «المطلوب: ج.م 1,250 في الشهر عشان يخلص ٣١ مايو ٢٠٢٧».
export function requiredText(amount: number, currency: string, dueDate: string): string {
  return `المطلوب: ${formatMoney(amount, currency)} في الشهر عشان يخلص ${formatDateAr(dueDate)}`;
}

export const remainingText = (remaining: number, currency: string): string =>
  remaining > 0.005 ? `فاضل ${formatMoney(remaining, currency)}` : 'وصل للمبلغ';

// One line of the period's movements of a fund: only the parts that happened, never an invented zero list.
export function flowsLine(f: FundFlows, currency: string): string {
  const parts: string[] = [];
  if (f.contributions > 0.005) parts.push(`حوّشت ${formatMoney(f.contributions, currency)}`);
  if (f.spending > 0.005) parts.push(`صرفت منه ${formatMoney(f.spending, currency)}`);
  if (f.released > 0.005) parts.push(`رجّعت منه ${formatMoney(f.released, currency)}`);
  return parts.length > 0 ? `في الفترة دي: ${parts.join(' · ')}` : 'مفيش حركة في الصندوق ده في الفترة دي.';
}

export const CONTRIBUTIONS_NOTE = 'التحويش والترجيع متسجّلين بيوم ما اتعملوا (حتى لو المعاملة نفسها بتاريخ قديم).';
export const SPENDING_NOTE = '«من صندوق» بتاريخ المصروف نفسه. لو المصروف اتعدّل أو اتمسح، اللي اتصرف من الصندوق عليه بيتشال من هنا.';
export const DANGLING_NOTE = 'فيه صرف من صندوق مصروفه مش موجود، فمتحسوب بيوم ما اتعمل.';
export const NOT_EXPENSE_NOTE = 'التحويش للصناديق مش مصروف، والصرف من صندوق مش بيقلّل معدل التحويش.';
export const RELEASE_NOTE = (cover: number, currency: string): string | null =>
  cover > 0.005 ? `منهم ${formatMoney(cover, currency)} اتاخدوا يغطّوا مصاريف.` : null;

// The achieved / archived line. The achieved date is today's status, not a history of when goals were achieved.
export function closedLine(c: Pick<ClosedFund, 'status' | 'achievedOn'>): string {
  if (c.status === 'archived') return 'مؤرشف';
  return `اتحقق ${c.achievedOn ? formatDateAr(c.achievedOn) : ''} (حسب حالته دلوقتي)`.replace('اتحقق  ', 'اتحقق ');
}

export function countsLine(activeGoals: number, otherFunds: number, achieved: number): string {
  const parts = [`${activeGoals} ${activeGoals === 1 ? 'هدف شغال' : 'أهداف شغالة'}`];
  if (otherFunds > 0) parts.push(`${otherFunds} ${otherFunds === 1 ? 'صندوق تاني' : 'صناديق تانية'}`);
  parts.push(`${achieved} ${achieved === 1 ? 'هدف اتحقق' : 'أهداف اتحققت'}`);
  return parts.join(' · ');
}

export const closedTitle = (count: number): string => `أهداف اتحققت وصناديق مؤرشفة (${count})`;

export const REQUIRED_LINE_LABEL = 'المطلوب في الشهر من دلوقتي';
export const TREND_NOTE = 'كل عمود هو اللي اتحوّش في الشهر ده (بيوم ما اتعمل). الشهور اللي الصندوق مكانش موجود فيها أو قبل بداية التتبع مش مرسومة.';
