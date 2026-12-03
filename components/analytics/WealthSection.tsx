import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { formatDateAr } from '@/components/ui/formatDateAr';
import { formatMoney } from '@/components/ui/formatMoney';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { MetricGroup } from '@/components/ui/MetricGroup';
import { Money } from '@/components/ui/Money';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { colors, opacity, radius, space, type ColorToken } from '@/constants/theme';
import type { AnalyticsPeriod } from '@/store/periods';
import type { WealthDay, WealthView } from '@/store/wealth';

import { LegendDot, LegendRow, useMeasuredWidth } from './common';
import { LocationSection, RunwaySection } from './MoneySections';
import { NetWorthChart } from './NetWorthChart';
import { periodLine, shareText } from './overviewUi';
import { RESERVED_COLOR } from './categoryIcons';
import { donutSlices, indexAt, sliceAt, stackedLayout } from './seriesLayout';
import {
  CLASS_COLORS,
  CLASS_LABELS,
  compositionLines,
  concentrationText,
  DIVERGED,
  exposureNote,
  exposureParts,
  FREE_COLOR,
  freeMoneyNote,
  freshnessLine,
  goldPricesLine,
  goldExposureValue,
  goldShareText,
  gramsText,
  historyNote,
  LAYER_COLORS,
  LAYER_LABELS,
  LIQUID_COLOR,
  MIN_CHART_DAYS,
  NO_COST,
  NON_LIQUID_COLOR,
  partialCostNote,
  rateText,
  REALIZED_NOTE,
  receivablesLine,
  shareBaseCaption,
  shareWithBase,
  type ShareBase,
} from './wealthUi';

interface WealthSectionProps {
  view: WealthView;
  period: AnalyticsPeriod;
  currency: string;
  priceSource: 'auto' | 'manual';
  accountName: (id: string) => string;
  currencyName: (code: string) => string;
  onOpenAssets: () => void;
}

// «الثروة» (Phase 4): today's position (composition, liquidity, currencies, accounts, gold) and, for the chosen period,
// how it moved from the daily snapshots. Every number comes from store/wealth.ts; nothing is computed here.
export function WealthSection(props: WealthSectionProps) {
  const { view, period, currency } = props;
  return (
    <View style={styles.wrap}>
      <Card variant="subtle">
        <AppText variant="secondary" color="textSecondary">
          {`الأرقام دي وضعك النهارده (${formatDateAr(view.asOf)}). الرسومات اللي تحت حسب الفترة: ${periodLine(period)}.`}
        </AppText>
      </Card>
      <View>
        <SectionHeader title="ثروتك متقسّمة إزاي" />
        <Composition {...props} />
      </View>
      <View>
        <SectionHeader title="سيولة ولا أصول" />
        <LiquiditySplit view={view} currency={currency} />
      </View>
      <View>
        <SectionHeader title="فلوسك تكفي لحد إمتى" />
        <RunwaySection runway={view.runway} currency={currency} />
      </View>
      <View>
        <SectionHeader title="العملات" />
        <Exposure {...props} />
      </View>
      <View>
        <SectionHeader title="الحسابات" />
        <Accounts {...props} />
      </View>
      <View>
        <SectionHeader title="الذهب" />
        <Gold {...props} />
      </View>
      <View>
        <SectionHeader title="ثروتك عبر الوقت" />
        <OverTime view={view} currency={currency} />
      </View>
      <View>
        <SectionHeader title="حسب البلد" />
        <LocationSection rows={view.byLocation} currency={currency} />
      </View>
    </View>
  );
}

// --- Composition: donut + list + reconciliation -------------------------------------------------------------------------

const DONUT = 200;
const OUTER = 92;
const INNER = 60;

function Composition({ view, currency, accountName, onOpenAssets }: WealthSectionProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const c = view.composition;
  const lines = compositionLines(c);
  const classNote = view.concentration.find((n) => n.kind === 'class');
  if (c.classes.length === 0) {
    return (
      <Card variant="subtle">
        <AppText variant="secondary" color="textSecondary" align="center">
          لسه مفيش أصول متسجّلة.
        </AppText>
      </Card>
    );
  }
  const slices = donutSlices(c.classes.map((k) => k.value), DONUT / 2, DONUT / 2, OUTER, INNER);
  const shown = selected !== null ? c.classes[selected] : null;
  return (
    <View style={styles.block}>
      <Card style={styles.card}>
        <View
          style={styles.donut}
          accessibilityLabel={`كل اللي تملكه ${formatMoney(c.grossAssets, currency)}: ${c.classes.map((k) => `${CLASS_LABELS[k.id]} ${shareText(k.tenths)}`).join('، ')}`}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => setSelected(sliceAt(e.nativeEvent.locationX, e.nativeEvent.locationY, DONUT / 2, DONUT / 2, OUTER, INNER, slices))}>
          <Svg width={DONUT} height={DONUT} pointerEvents="none">
            {slices.map((s, i) =>
              s.d ? <Path key={i} d={s.d} fill={colors[CLASS_COLORS[c.classes[i].id]]} opacity={selected === null || selected === i ? 1 : 0.35} /> : null
            )}
          </Svg>
          <View style={styles.center} pointerEvents="none">
            <AppText variant="caption" color="textSecondary" align="center">
              {shown ? CLASS_LABELS[shown.id] : 'كل اللي تملكه'}
            </AppText>
            <AppText variant="moneyRow" align="center">
              {formatMoney(shown ? shown.value : c.grossAssets, currency)}
            </AppText>
            {shown && (
              <AppText variant="caption" color="textSecondary" align="center">
                {shareWithBase(shown.tenths, 'owned')}
              </AppText>
            )}
          </View>
        </View>
        <BaseCaption base="owned" />
        {c.classes.map((k) => (
          <View key={k.id} style={styles.row}>
            <View style={[styles.swatch, { backgroundColor: colors[CLASS_COLORS[k.id]] }]} />
            <AppText variant="secondary" style={styles.flex}>
              {CLASS_LABELS[k.id]}
            </AppText>
            <AppText variant="caption" color="textSecondary">
              {shareText(k.tenths)}
            </AppText>
            <Money amount={k.value} currency={currency} size="row" />
          </View>
        ))}
        <View style={styles.divider} />
        {lines.map((l) => (
          <View key={l.label} style={styles.row}>
            <AppText variant={l.sign === '=' ? 'bodyStrong' : 'secondary'} color={l.sign === '=' ? 'text' : 'textSecondary'} style={styles.flex}>
              {`${l.sign ? `${l.sign} ` : ''}${l.label}`}
            </AppText>
            {l.amount === null ? (
              <AppText variant="secondary" color="textMuted">
                {l.note}
              </AppText>
            ) : (
              <Money amount={l.amount} currency={currency} size="row" tone={l.sign === '=' ? 'default' : 'muted'} />
            )}
          </View>
        ))}
        <AppText variant="micro" color="textMuted">
          الحسابات اللي بالسالب والالتزامات بتتطرح تحت، مش جوه الدايرة.
        </AppText>
      </Card>
      {view.openReceivables !== null && (
        <Card variant="subtle">
          <AppText variant="secondary" color="textSecondary">
            {receivablesLine(view.openReceivables, currency)}
          </AppText>
        </Card>
      )}
      {classNote && (
        <Card variant="subtle">
          <AppText variant="secondary" color="textSecondary">
            {concentrationText(classNote, accountName)}
          </AppText>
        </Card>
      )}
      <Pressable onPress={onOpenAssets} accessibilityRole="button" style={({ pressed }) => pressed && styles.pressed}>
        <AppText variant="secondary" color="primary800">
          شوف الأصول بالتفصيل
        </AppText>
      </Pressable>
    </View>
  );
}

// --- Liquid vs not; reserved vs free inside the liquid -----------------------------------------------------------------

function SplitBar({ parts }: { parts: { value: number; color: ColorToken }[] }) {
  return (
    <View style={styles.bar}>
      {parts.map((p, i) => (p.value > 0 ? <View key={i} style={{ flex: p.value, backgroundColor: colors[p.color] }} /> : null))}
    </View>
  );
}

function LiquiditySplit({ view, currency }: { view: WealthView; currency: string }) {
  const { liquid, nonLiquid, liquidTenths, reserved, free } = view.liquidity;
  const note = freeMoneyNote(free, currency);
  const splitShown = reserved !== null && free !== null && reserved >= 0 && free >= 0 && reserved + free > 0.005;
  return (
    <Card style={styles.card}>
      {liquidTenths !== null && <BaseCaption base="owned" />}
      {liquidTenths !== null && <SplitBar parts={[{ value: liquid, color: LIQUID_COLOR }, { value: nonLiquid, color: NON_LIQUID_COLOR }]} />}
      <Line2 color={LIQUID_COLOR} label="سيولة (في الحسابات)" share={liquidTenths} amount={liquid} currency={currency} />
      <Line2 color={NON_LIQUID_COLOR} label="ذهب وعملات أجنبية" share={liquidTenths === null ? null : 1000 - liquidTenths} amount={nonLiquid} currency={currency} />
      <View style={styles.divider} />
      <AppText variant="caption" color="textSecondary">
        جوه السيولة
      </AppText>
      {splitShown && <SplitBar parts={[{ value: reserved!, color: RESERVED_COLOR }, { value: free!, color: FREE_COLOR }]} />}
      {reserved !== null && <Line2 color={RESERVED_COLOR} label="محجوز للصناديق" share={null} amount={reserved} currency={currency} />}
      {free !== null && <Line2 color={FREE_COLOR} label="الفلوس الحرة" share={null} amount={free} currency={currency} />}
      {note && (
        <AppText variant="caption" color={free !== null && free < 0 ? 'warning' : 'textMuted'}>
          {note}
        </AppText>
      )}
      <AppText variant="micro" color="textMuted">
        المحجوز والحر جزء من السيولة نفسها، مش فلوس زيادة عليها.
      </AppText>
    </Card>
  );
}

function Line2({ color, label, share, amount, currency }: { color: ColorToken; label: string; share: number | null; amount: number; currency: string }) {
  return (
    <View style={styles.row}>
      <View style={[styles.swatch, { backgroundColor: colors[color] }]} />
      <AppText variant="secondary" style={styles.flex}>
        {label}
      </AppText>
      {share !== null && (
        <AppText variant="caption" color="textSecondary">
          {shareText(share)}
        </AppText>
      )}
      <Money amount={amount} currency={currency} size="row" />
    </View>
  );
}

// --- Currency exposure ---------------------------------------------------------------------------------------------------

function Exposure({ view, currency, currencyName, priceSource }: WealthSectionProps) {
  const e = view.exposure;
  const note = exposureNote(e.noShareReason);
  if (e.rows.length === 0) {
    return (
      <Card variant="subtle">
        <AppText variant="secondary" color="textSecondary" align="center">
          لسه مفيش فلوس متسجّلة.
        </AppText>
      </Card>
    );
  }
  const max = Math.max(...e.rows.map((r) => Math.abs(r.value)));
  return (
    <Card style={styles.list}>
      {e.sharesShown && <BaseCaption base="netWorth" />}
      {e.rows.map((r) => {
        const isGold = r.key === 'gold';
        const subtitle = !isGold && r.parts ? exposureParts(r.parts, r.key) : '';
        return (
          <View key={r.key} style={styles.rankBlock}>
            <View style={styles.row}>
              <AppText variant="secondary" style={styles.flex}>
                {isGold ? 'ذهب' : currencyName(r.key)}
              </AppText>
              {r.tenths !== null && (
                <AppText variant="caption" color="textSecondary">
                  {shareText(r.tenths)}
                </AppText>
              )}
              {isGold ? (
                // The weight, and next to it its value in the reporting currency.
                <View>
                  <AppText variant="moneyRow">{gramsText(r.grams ?? 0)}</AppText>
                  <AppText variant="caption" color="textSecondary">
                    {goldExposureValue(r.value, currency)}
                  </AppText>
                </View>
              ) : r.key === currency ? (
                <Money amount={r.value} currency={currency} size="row" />
              ) : (
                <Money amount={r.native!} currency={r.key} size="row" converted={{ amount: r.value, currency }} />
              )}
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${max > 0 ? (Math.max(0, r.value) / max) * 100 : 0}%`, backgroundColor: colors[isGold ? 'gold' : 'primary'] }]} />
            </View>
            {!!subtitle && (
              <AppText variant="micro" color="textMuted">
                {subtitle}
              </AppText>
            )}
            {r.rate !== null && (
              <AppText variant="micro" color="textMuted">
                {rateText(r.key, r.rate, currency)}
              </AppText>
            )}
          </View>
        );
      })}
      {note && (
        <AppText variant="caption" color="textSecondary">
          {note}
        </AppText>
      )}
      <AppText variant="micro" color="textMuted">
        {`${freshnessLine('fx', e.ratesUpdatedAt, priceSource)}. الذهب بيتسعّر بالجنيه بس قيمته ماشية مع سعر الذهب، فله سطر لوحده.`}
      </AppText>
    </Card>
  );
}

// --- Accounts ------------------------------------------------------------------------------------------------------------

function Accounts({ view, currency, accountName }: WealthSectionProps) {
  const d = view.accounts;
  const note = view.concentration.find((n) => n.kind === 'account');
  if (d.rows.length === 0 && d.overdrawn.length === 0) {
    return (
      <Card variant="subtle">
        <AppText variant="secondary" color="textSecondary" align="center">
          مفيش حسابات فيها فلوس.
        </AppText>
      </Card>
    );
  }
  const max = d.rows[0]?.value ?? 0;
  return (
    <View style={styles.block}>
      <Card style={styles.list}>
        {d.rows.length > 0 && <BaseCaption base="owned" />}
        {d.rows.map((r) => (
          <View key={r.id} style={styles.rankBlock}>
            <View style={styles.row}>
              <AppText variant="secondary" numberOfLines={1} style={styles.flex}>
                {`${accountName(r.id)}${r.archived ? ' · مؤرشف' : ''}`}
              </AppText>
              <AppText variant="caption" color="textSecondary">
                {shareText(r.tenths ?? 0)}
              </AppText>
              <Money amount={r.native} currency={r.currency} size="row" {...(r.currency !== currency ? { converted: { amount: r.value, currency } } : {})} />
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${max > 0 ? (r.value / max) * 100 : 0}%`, backgroundColor: colors.primary }]} />
            </View>
          </View>
        ))}
        {d.overdrawn.length > 0 && (
          <>
            <View style={styles.divider} />
            <AppText variant="caption" color="textSecondary">
              حسابات بالسالب
            </AppText>
            {d.overdrawn.map((r) => (
              <View key={r.id} style={styles.row}>
                <AppText variant="secondary" numberOfLines={1} style={styles.flex}>
                  {accountName(r.id)}
                </AppText>
                <Money amount={r.native} currency={r.currency} size="row" {...(r.currency !== currency ? { converted: { amount: r.value, currency } } : {})} />
              </View>
            ))}
          </>
        )}
        <AppText variant="micro" color="textMuted">
          {`كل اللي تملكه = الحسابات والذهب والعملات.${d.emptyCount > 0 ? ` ${d.emptyCount === 1 ? 'حساب واحد فاضي مش ظاهر' : `${d.emptyCount} حسابات فاضية مش ظاهرة`}.` : ''}`}
        </AppText>
      </Card>
      {note && (
        <Card variant="subtle">
          <AppText variant="secondary" color="textSecondary">
            {concentrationText(note, accountName)}
          </AppText>
        </Card>
      )}
    </View>
  );
}

// --- Gold ----------------------------------------------------------------------------------------------------------------

function Gold({ view, currency, priceSource, onOpenAssets }: WealthSectionProps) {
  const g = view.gold;
  if (!g) {
    return (
      <Card variant="subtle">
        <AppText variant="secondary" color="textSecondary" align="center">
          لسه معندكش ذهب مسجّل.
        </AppText>
      </Card>
    );
  }
  const partial = partialCostNote(g);
  const points = view.history.days.map((d) => ({ date: d.date, value: d.gold, ledgerDiverged: d.ledgerDiverged }));
  const recorded = points.filter((p) => p.value !== null).length;
  return (
    <View style={styles.block}>
      <MetricGroup
        metrics={[
          { label: 'الوزن', value: <AppText variant="moneyRow" align="center">{gramsText(g.grams)}</AppText>, tone: 'gold' },
          { label: 'قيمته النهارده', value: <Money amount={g.value} currency={currency} size="row" align="center" />, tone: 'gold' },
          { label: 'من صافي الثروة', value: <AppText variant="moneyRow" align="center">{goldShareText(g.shareOfNetWorth)}</AppText>, tone: 'gold' },
        ]}
      />
      <ListGroup>
        {g.rows.map((r) => (
          <ListRow
            key={r.karat}
            title={`عيار ${r.karat}`}
            subtitle={`${gramsText(r.grams)} · الجرام ${formatMoney(r.pricePerGram, currency)}${
              r.costed ? ` · متوسط تكلفة الجرام ${formatMoney(r.costed.avgCostPerGram, currency)}` : ` · ${NO_COST}`
            }`}
            subtitleLines={2}
            icon="diamond"
            iconTone="gold"
            trailing={<Money amount={r.value} currency={currency} size="row" align="left" />}
          />
        ))}
      </ListGroup>
      <Card style={styles.card}>
        <AppText variant="caption" color="textSecondary">
          التكلفة والفرق
        </AppText>
        {g.costed ? (
          <>
            <Row label="اتشترى بـ" amount={g.costed.cost} currency={currency} />
            <Row label="متوسط تكلفة الجرام" amount={g.costed.avgCostPerGram} currency={currency} />
            <Row label="قيمته النهارده" amount={g.costed.value} currency={currency} />
            <View style={styles.row}>
              <AppText variant="secondary" style={styles.flex}>
                الفرق لحد النهارده (مش محقق)
              </AppText>
              <Money amount={g.costed.pnl} currency={currency} size="row" showSign tone={g.costed.pnl >= 0 ? 'positive' : 'default'} />
            </View>
            {partial && (
              <AppText variant="caption" color="textSecondary">
                {partial}
              </AppText>
            )}
          </>
        ) : (
          <AppText variant="secondary" color="textSecondary">
            {`${NO_COST}، فمتوسط التكلفة والفرق مش محسوبين.`}
          </AppText>
        )}
        <AppText variant="micro" color="textMuted">
          {REALIZED_NOTE}
        </AppText>
        <AppText variant="micro" color="textMuted">
          {`سعر الجرام: ${goldPricesLine(g.rows, currency)}. ${freshnessLine('gold', g.prices.updatedAt, priceSource)}${g.prices.localPremiumPct ? ` · فرق السوق المحلي ${g.prices.localPremiumPct}%` : ''}. القيمة بسعر السوق، مش سعر البيع للمحل.`}
        </AppText>
      </Card>
      <Card style={styles.card}>
        <AppText variant="caption" color="textSecondary">
          قيمة الذهب عبر الوقت
        </AppText>
        {recorded >= MIN_CHART_DAYS ? (
          <NetWorthChart points={points} currency={currency} color="gold" fill="goldSurface" title="قيمة الذهب" />
        ) : null}
        <AppText variant="micro" color="textMuted">
          {historyNote(recorded, view.history.firstRecorded)}
        </AppText>
      </Card>
      <Pressable onPress={onOpenAssets} accessibilityRole="button" style={({ pressed }) => pressed && styles.pressed}>
        <AppText variant="secondary" color="primary800">
          سجّل تكلفة الذهب أو عدّله من الأصول
        </AppText>
      </Pressable>
    </View>
  );
}

// What the shares under it are shares of (decision 2: every share carries its base).
function BaseCaption({ base }: { base: ShareBase }) {
  return (
    <AppText variant="caption" color="textSecondary">
      {shareBaseCaption(base)}
    </AppText>
  );
}

function Row({ label, amount, currency }: { label: string; amount: number; currency: string }) {
  return (
    <View style={styles.row}>
      <AppText variant="secondary" style={styles.flex}>
        {label}
      </AppText>
      <Money amount={amount} currency={currency} size="row" />
    </View>
  );
}

// --- Composition over time (stacked, daily snapshots only) -----------------------------------------------------------------

const STACK_HEIGHT = 140;

function OverTime({ view, currency }: { view: WealthView; currency: string }) {
  const [width, onLayout] = useMeasuredWidth();
  const [selected, setSelected] = useState<number | null>(null);
  const days = view.history.days;
  const stackable = days.filter((d) => d.stack !== null).length;
  const recorded = view.history.recordedDays;
  const diverged = days.filter((d) => d.ledgerDiverged).length;
  const unstackable = recorded - stackable;
  const layout = stackedLayout(days.map((d) => d.stack), width, STACK_HEIGHT);
  const pick = (x: number) => setSelected(indexAt(x, days.length, width));
  const shown: WealthDay | null = selected !== null ? days[selected] ?? null : null;
  return (
    <Card style={styles.card}>
      {stackable >= MIN_CHART_DAYS && (
        <>
          <AppText variant="caption" color="textSecondary">
            {shown ? dayLine(shown, currency) : 'دوس أو اسحب على الرسم عشان تشوف يوم معيّن.'}
          </AppText>
          <View
            onLayout={onLayout}
            style={{ height: STACK_HEIGHT }}
            accessibilityLabel={`تكوين ثروتك عبر الوقت: ${stackable} يوم متسجّل من ${days.length}`}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
            onResponderMove={(e) => pick(e.nativeEvent.locationX)}>
            {width > 0 && (
              <Svg width={width} height={STACK_HEIGHT} pointerEvents="none">
                {layout.areas.map((paths, k) => paths.map((d, i) => <Path key={`${k}-${i}`} d={d} fill={colors[LAYER_COLORS[k]]} opacity={0.85} />))}
                {layout.lone.map((bar, i) =>
                  bar.segments.map((s, k) => <Rect key={`b${i}-${k}`} x={bar.x} y={s.y} width={bar.w} height={Math.max(0, s.h)} fill={colors[LAYER_COLORS[k]]} />)
                )}
                {selected !== null && layout.xs[selected] !== undefined && (
                  <Line x1={layout.xs[selected]} x2={layout.xs[selected]} y1={0} y2={STACK_HEIGHT} stroke={colors.borderStrong} strokeWidth={1} />
                )}
                {selected !== null && layout.tops[selected] !== null && layout.tops[selected] !== undefined && (
                  <Circle cx={layout.xs[selected]} cy={layout.tops[selected]!} r={4} fill={colors.text} />
                )}
              </Svg>
            )}
          </View>
          <View style={styles.axis}>
            <AppText variant="micro" color="textMuted">
              {formatDateAr(days[0].date, { year: false })}
            </AppText>
            <AppText variant="micro" color="textMuted">
              {formatDateAr(days[days.length - 1].date, { year: false })}
            </AppText>
          </View>
          <LegendRow>
            {LAYER_LABELS.map((label, k) => (
              <LegendDot key={label} color={LAYER_COLORS[k]} label={label} />
            ))}
          </LegendRow>
        </>
      )}
      <AppText variant="micro" color="textMuted">
        {historyNote(stackable, view.history.firstRecorded)}
      </AppText>
      {unstackable > 0 && (
        <AppText variant="micro" color="textMuted">
          {`${unstackable === 1 ? 'يوم واحد' : `${unstackable} أيام`} فيهم حساب بالسالب مش مرسومين في التكوين.`}
        </AppText>
      )}
      {diverged > 0 && (
        <AppText variant="micro" color="textMuted">
          {`${diverged === 1 ? 'يوم واحد' : `${diverged} أيام`} ${DIVERGED}: الأرصدة محسوبة من المعاملات زي ما هي دلوقتي.`}
        </AppText>
      )}
      <AppText variant="micro" color="textMuted">
        الالتزامات مش جوه الرسم، والتكوين بأسعار كل يوم.
      </AppText>
    </Card>
  );
}

function dayLine(day: WealthDay, currency: string): string {
  const date = formatDateAr(day.date);
  if (day.stack === null) return `${date}: ${day.netWorth === null ? 'مفيش تسجيل اليوم ده' : 'فيه حساب بالسالب، مش مرسوم'}`;
  const parts = LAYER_LABELS.map((label, k) => `${label} ${formatMoney(day.stack![k], currency)}`);
  return `${date}: ${parts.join(' · ')}${day.ledgerDiverged ? ` · ${DIVERGED}` : ''}`;
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  block: { gap: space.sm },
  card: { gap: space.sm },
  list: { gap: space.md },
  donut: { width: DONUT, height: DONUT, alignSelf: 'center' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xxxl },
  row: { flexDirection: 'row-reverse', alignItems: 'center', gap: space.sm },
  rankBlock: { gap: space.xxs },
  swatch: { width: 10, height: 10, borderRadius: radius.pill },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.divider, marginVertical: space.xxs },
  bar: { flexDirection: 'row-reverse', height: 10, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.progressTrack },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.progressTrack, overflow: 'hidden', flexDirection: 'row-reverse' },
  fill: { height: 6 },
  // Time runs left to right (like the other Analytics charts): the first day on the left.
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  pressed: { opacity: opacity.pressed },
  flex: { flex: 1 },
});
