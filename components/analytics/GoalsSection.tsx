import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { formatDateAr } from '@/components/ui/formatDateAr';
import { formatMoney } from '@/components/ui/formatMoney';
import { MetricGroup } from '@/components/ui/MetricGroup';
import { Money } from '@/components/ui/Money';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { colors, opacity, space, type as typeScale, type ColorToken } from '@/constants/theme';
import type { ContributionTrend, FundFlows, GoalCard, GoalsView } from '@/store/goals';
import type { AnalyticsPeriod } from '@/store/periods';
import { formatPercent } from '@/utils/formatters';

import { compactNumber, monthShort } from './analyticsUi';
import { LegendDot, LegendRow, useMeasuredWidth } from './common';
import {
  closedLine,
  closedTitle,
  CONTRIBUTION_COLOR,
  CONTRIBUTIONS_NOTE,
  countsLine,
  DANGLING_NOTE,
  estimateText,
  flowsLine,
  FUND_TYPE_LABELS,
  nativeList,
  NOT_EXPENSE_NOTE,
  RELEASE_NOTE,
  RELEASED_COLOR,
  remainingText,
  REQUIRED_LINE_LABEL,
  requiredText,
  SPENDING_NOTE,
  SPENT_COLOR,
  TREND_NOTE,
} from './goalsUi';
import { periodLine, reasonText } from './overviewUi';
import { singleBars } from './seriesLayout';

interface GoalsSectionProps {
  view: GoalsView;
  period: AnalyticsPeriod;
  currency: string;
  dailySince: string | null;
}

// «الأهداف» (Phase 5a): reserved vs free, every active fund (the old «الصناديق» cards with more detail), the period's
// fund movements kept as three separate things, the monthly contributions, and the achieved / archived funds. Every
// number comes from store/goals.ts.
export function GoalsSection({ view, period, currency, dailySince }: GoalsSectionProps) {
  return (
    <View style={styles.wrap}>
      <Card variant="subtle">
        <AppText variant="secondary" color="textSecondary">
          {`المحجوز والأهداف دي وضعك النهارده (${formatDateAr(view.asOf)}). الحركات والرسم حسب الفترة: ${periodLine(period)}.`}
        </AppText>
      </Card>
      <View>
        <SectionHeader title="المحجوز والحر" />
        <Summary view={view} currency={currency} dailySince={dailySince} />
      </View>
      <View>
        <SectionHeader title="الحركة في الفترة دي" />
        <PeriodFlows view={view} currency={currency} />
      </View>
      <View>
        <SectionHeader title="أهدافك وصناديقك" />
        <Cards view={view} currency={currency} />
      </View>
      <View>
        <SectionHeader title="التحويش كل شهر" />
        <Trend view={view} currency={currency} />
      </View>
      <Closed view={view} currency={currency} />
    </View>
  );
}

// --- Summary --------------------------------------------------------------------------------------------------------------

function Summary({ view, currency, dailySince }: { view: GoalsView; currency: string; dailySince: string | null }) {
  const s = view.summary;
  const end = s.atPeriodEnd;
  return (
    <View style={styles.block}>
      <MetricGroup
        metrics={[
          { label: 'محجوز للصناديق', value: s.reserved === null ? <AppText variant="moneyRow" align="center">—</AppText> : <Money amount={s.reserved} currency={currency} size="row" align="center" /> },
          { label: 'الفلوس الحرة', value: s.free === null ? <AppText variant="moneyRow" align="center">—</AppText> : <Money amount={s.free} currency={currency} size="row" align="center" /> },
          { label: 'السيولة', value: s.liquid === null ? <AppText variant="moneyRow" align="center">—</AppText> : <Money amount={s.liquid} currency={currency} size="row" align="center" /> },
        ]}
      />
      <Card style={styles.card}>
        <AppText variant="secondary">{countsLine(s.activeGoals, s.activeOtherFunds, s.achievedGoals)}</AppText>
        <AppText variant="caption" color="textSecondary">
          المحجوز جزء من السيولة: المحجوز + الحر = السيولة بالظبط.
        </AppText>
        {s.unresolved && (
          <AppText variant="caption" color="textSecondary">
            {`منهم ${formatMoney(s.unresolved.value, currency)} محجوز قديم مش متحدد حسابه (${nativeList(s.unresolved.native)})، ومش بيتنسب لأي حساب.`}
          </AppText>
        )}
        {end && (
          <AppText variant="caption" color="textSecondary">
            {end.reserved.value === null
              ? `المحجوز في آخر الفترة (${formatDateAr(end.date)}): ${reasonText(end.reserved.reason, { dailySince })}`
              : `المحجوز في آخر الفترة (${formatDateAr(end.date)}): ${formatMoney(end.reserved.value, currency)} (من السجل اليومي)`}
          </AppText>
        )}
      </Card>
    </View>
  );
}

// --- The period's movements -----------------------------------------------------------------------------------------------

function FlowRow({ color, label, amount, currency }: { color: ColorToken; label: string; amount: number; currency: string }) {
  return (
    <View style={styles.row}>
      <View style={[styles.swatch, { backgroundColor: colors[color] }]} />
      <AppText variant="secondary" style={styles.flex}>
        {label}
      </AppText>
      <Money amount={amount} currency={currency} size="row" />
    </View>
  );
}

function PeriodFlows({ view, currency }: { view: GoalsView; currency: string }) {
  const t: FundFlows | null = view.periodTotals;
  if (!t) {
    return (
      <Card variant="subtle">
        <AppText variant="secondary" color="textSecondary" align="center">
          الفترة دي قبل بداية التتبع.
        </AppText>
      </Card>
    );
  }
  const cover = RELEASE_NOTE(t.cover, currency);
  return (
    <Card style={styles.card}>
      <FlowRow color={CONTRIBUTION_COLOR} label="اتحوّش للصناديق" amount={t.contributions} currency={currency} />
      <FlowRow color={SPENT_COLOR} label="اتصرف من صناديق («من صندوق»)" amount={t.spending} currency={currency} />
      <FlowRow color={RELEASED_COLOR} label="اترجّع من الصناديق" amount={t.released} currency={currency} />
      {cover && (
        <AppText variant="caption" color="textSecondary">
          {cover}
        </AppText>
      )}
      <AppText variant="micro" color="textMuted">
        {NOT_EXPENSE_NOTE}
      </AppText>
      <AppText variant="micro" color="textMuted">
        {CONTRIBUTIONS_NOTE}
      </AppText>
      <AppText variant="micro" color="textMuted">
        {SPENDING_NOTE}
      </AppText>
      {view.danglingSpends && (
        <AppText variant="micro" color="textMuted">
          {DANGLING_NOTE}
        </AppText>
      )}
    </Card>
  );
}

// --- Cards ------------------------------------------------------------------------------------------------------------------

function Cards({ view, currency }: { view: GoalsView; currency: string }) {
  if (view.cards.length === 0) {
    return (
      <Card variant="subtle">
        <AppText variant="secondary" color="textSecondary" align="center">
          لسه معندكش صناديق شغالة.
        </AppText>
      </Card>
    );
  }
  return (
    <View style={styles.block}>
      {view.cards.map((card) => (
        <FundCard key={card.fund.id} card={card} currency={currency} />
      ))}
    </View>
  );
}

function FundCard({ card, currency }: { card: GoalCard; currency: string }) {
  const f = card.projection;
  const fc = card.fund.currency;
  // «فيه: …»: the old card's line (cash by currency + linked gold), unchanged.
  const cash = Object.keys(f.cashByCurrency)
    .filter((c) => Math.abs(f.cashByCurrency[c]) > 0.005)
    .map((c) => formatMoney(f.cashByCurrency[c], c));
  const holds = [...cash, ...(f.linkedValue > 0.005 ? [`ذهب ${formatMoney(f.linkedValue, f.currency)}`] : [])];
  const r = card.reporting;
  const estimateColor = f.status === 'stalled' || f.lateVsDue ? 'warning' : 'primary700';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/fund/[id]', params: { id: card.fund.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${f.name}، ${formatPercent(f.pct)}`}
      style={({ pressed }) => pressed && { opacity: opacity.pressed }}>
      <Card style={styles.card}>
        <View style={styles.row}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
            {f.name}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {FUND_TYPE_LABELS[card.fund.type]}
          </AppText>
          <AppText variant="bodyStrong" color={f.status === 'completed' ? 'primary700' : 'text'}>
            {formatPercent(Math.min(f.pct, 9.99))}
          </AppText>
        </View>
        <ProgressBar progress={f.pct} height={6} />
        <AppText variant="secondary" color="textSecondary">
          {`${formatMoney(f.current, f.currency)} من ${formatMoney(f.target, f.currency)} · ${remainingText(card.remaining, fc)}`}
        </AppText>
        {r && (
          <AppText variant="caption" color="textMuted">
            {`≈ ${formatMoney(r.target, currency)} الهدف · ${remainingText(r.remaining, currency)}`}
          </AppText>
        )}
        {holds.length > 0 && (
          <AppText variant="caption" color="textSecondary">
            فيه: {holds.join(' + ')}
          </AppText>
        )}
        {card.holding.unresolved.length > 0 && (
          <AppText variant="caption" color="textSecondary">
            {`منهم محجوز قديم مش متحدد حسابه: ${nativeList(card.holding.unresolved)}`}
          </AppText>
        )}
        {card.requiredMonthly !== null && card.dueDate && (
          <AppText variant="caption" color="textSecondary">
            {requiredText(card.requiredMonthly, fc, card.dueDate)}
            {r?.requiredMonthly != null ? ` (≈ ${formatMoney(r.requiredMonthly, currency)})` : ''}
          </AppText>
        )}
        <AppText variant="secondary" color={estimateColor}>
          {estimateText(card)}
        </AppText>
        {card.period && (
          <AppText variant="caption" color="textSecondary">
            {flowsLine(card.period.native, fc)}
          </AppText>
        )}
      </Card>
    </Pressable>
  );
}

// --- Monthly contributions -------------------------------------------------------------------------------------------------

const PLOT_HEIGHT = 140;
const LABEL_HEIGHT = 22;

function Trend({ view, currency }: { view: GoalsView; currency: string }) {
  const [scope, setScope] = useState('all');
  const [width, onLayout] = useMeasuredWidth();
  const [selected, setSelected] = useState<number | null>(null);
  const trend: ContributionTrend = view.trends.find((t) => t.scope === scope) ?? view.trends[0];
  const months = trend.months;
  const nameOf = (id: string) => view.cards.find((c) => c.fund.id === id)?.fund.name ?? '';
  const layout = singleBars(months.map((m) => m.value ?? 0), width, PLOT_HEIGHT, trend.required);
  const pick = (x: number) => setSelected(Math.min(months.length - 1, Math.max(0, Math.floor((x - layout.plotLeft) / layout.slotWidth))));
  const shown = selected !== null ? months[selected] : null;
  return (
    <Card style={styles.card}>
      {view.cards.length > 0 && (
        <ChipRow>
          <Chip label="كل الصناديق" selected={scope === 'all'} onPress={() => setScope('all')} />
          {view.cards.map((c) => (
            <Chip key={c.fund.id} label={c.fund.name} selected={scope === c.fund.id} onPress={() => setScope(c.fund.id)} />
          ))}
        </ChipRow>
      )}
      <AppText variant="caption" color="textSecondary">
        {shown
          ? `${monthShort(shown.month)} ${shown.month.slice(0, 4)}: ${shown.value === null ? 'مش مرسوم (الصندوق مكانش موجود أو قبل التتبع)' : formatMoney(shown.value, trend.currency)}${shown.inProgress ? ' · لسه شغال' : ''}`
          : `دوس على عمود عشان تشوف مبلغه${scope === 'all' ? '' : ` (${nameOf(scope)})`}.`}
      </AppText>
      <View
        onLayout={onLayout}
        style={{ height: PLOT_HEIGHT + LABEL_HEIGHT }}
        accessibilityLabel={`التحويش كل شهر: ${months.length} شهر`}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}>
        {width > 0 && (
          <Svg width={width} height={PLOT_HEIGHT + LABEL_HEIGHT} pointerEvents="none">
            {layout.ticks.map((t) => (
              <Line key={`g${t.value}`} x1={layout.plotLeft} x2={width} y1={t.y} y2={t.y} stroke={colors.divider} strokeWidth={1} />
            ))}
            {layout.ticks.map((t) => (
              <SvgText key={`t${t.value}`} x={layout.plotLeft - 6} y={t.y + 4} fontSize={typeScale.micro.fontSize} fill={colors.textMuted} textAnchor="end">
                {compactNumber(t.value)}
              </SvgText>
            ))}
            {layout.bars.map((b, i) => {
              const m = months[i];
              if (m.value === null) return null;
              const dash = m.inProgress ? '3 2' : undefined;
              return (
                <Rect
                  key={`b${i}`}
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  fill={colors[CONTRIBUTION_COLOR]}
                  opacity={(m.inProgress ? 0.45 : 1) * (selected === null || selected === i ? 1 : 0.6)}
                  stroke={dash ? colors[CONTRIBUTION_COLOR] : undefined}
                  strokeDasharray={dash}
                />
              );
            })}
            {layout.refY !== null && <Line x1={layout.plotLeft} x2={width} y1={layout.refY} y2={layout.refY} stroke={colors.textSecondary} strokeWidth={1.5} strokeDasharray="5 4" />}
            {months.map((m, i) => (
              <SvgText
                key={`x${i}`}
                x={layout.plotLeft + i * layout.slotWidth + layout.slotWidth / 2}
                y={PLOT_HEIGHT + 15}
                fontSize={typeScale.micro.fontSize}
                fill={m.inProgress ? colors.textSecondary : colors.textMuted}
                textAnchor="middle">
                {months.length > 8 && i % 2 === 1 && i !== months.length - 1 ? '' : monthShort(m.month)}
              </SvgText>
            ))}
          </Svg>
        )}
      </View>
      <LegendRow>
        <LegendDot color={CONTRIBUTION_COLOR} label="اللي اتحوّش" />
        {trend.required !== null && <LegendDot color="textSecondary" label={`${REQUIRED_LINE_LABEL}: ${formatMoney(trend.required, trend.currency)}`} />}
      </LegendRow>
      {months.some((m) => m.inProgress) && (
        <AppText variant="micro" color="textMuted">
          العمود الباهت لسه شغال.
        </AppText>
      )}
      <AppText variant="micro" color="textMuted">
        {TREND_NOTE}
      </AppText>
      {trend.required !== null && (
        <AppText variant="micro" color="textMuted">
          الخط المتقطع هو المطلوب من النهارده لحد ميعاد الهدف، مش المطلوب اللي كان زمان.
        </AppText>
      )}
    </Card>
  );
}

// --- Achieved and archived (collapsed) ---------------------------------------------------------------------------------------

function Closed({ view, currency }: { view: GoalsView; currency: string }) {
  const [open, setOpen] = useState(false);
  if (view.closed.length === 0) return null;
  return (
    <View style={styles.block}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.toggle, pressed && { opacity: opacity.pressed }]}>
        <AppText variant="bodyStrong">{closedTitle(view.closed.length)}</AppText>
        <MaterialIcons name={open ? 'expand-less' : 'expand-more'} size={22} color={colors.textSecondary} />
      </Pressable>
      {open &&
        view.closed.map((c) => (
          <Pressable
            key={c.fund.id}
            onPress={() => router.push({ pathname: '/fund/[id]', params: { id: c.fund.id } })}
            accessibilityRole="button"
            style={({ pressed }) => pressed && { opacity: opacity.pressed }}>
            <Card variant="subtle" style={styles.card}>
              <View style={styles.row}>
                <AppText variant="secondary" numberOfLines={1} style={styles.flex}>
                  {c.fund.name}
                </AppText>
                <AppText variant="caption" color="textSecondary">
                  {closedLine(c)}
                </AppText>
              </View>
              <AppText variant="caption" color="textSecondary">
                {`اتحوّش فيه ${formatMoney(c.contributed, c.fund.currency)} · اتصرف منه ${formatMoney(c.spent, c.fund.currency)}`}
              </AppText>
              {c.holding.reserved.length + c.holding.unresolved.length > 0 && (
                <AppText variant="caption" color="textSecondary">
                  {`لسه محجوز فيه: ${nativeList([...c.holding.reserved, ...c.holding.unresolved])} (≈ ${formatMoney(c.holding.value, currency)})`}
                </AppText>
              )}
            </Card>
          </Pressable>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  block: { gap: space.sm },
  card: { gap: space.xs },
  row: { flexDirection: 'row-reverse', alignItems: 'center', gap: space.sm },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  toggle: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.xs },
  flex: { flex: 1 },
});
