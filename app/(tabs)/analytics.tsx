import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { currencyOptions } from '@/components/analytics/analyticsUi';
import { GoalsSection } from '@/components/analytics/GoalsSection';
import { HealthSection } from '@/components/analytics/HealthSection';
import { InsightList, InsightsMore, type AnalyticsSection } from '@/components/analytics/InsightList';
import { OverviewSection, type OverviewCardId } from '@/components/analytics/OverviewSection';
import { PeriodPill, PeriodSheet, type PeriodChoice } from '@/components/analytics/PeriodSheet';
import { SpendingSection } from '@/components/analytics/SpendingSection';
import { WealthSection } from '@/components/analytics/WealthSection';
import { AppText } from '@/components/ui/AppText';
import { Chip, ChipRow, ChipScroller } from '@/components/ui/Chip';
import { LoadingView } from '@/components/ui/LoadingView';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Segment } from '@/components/ui/Segment';
import { currencyNameAr } from '@/constants/currencies';
import { colors, space } from '@/constants/theme';
import * as analytics from '@/store/analytics';
import type { FootprintSegment } from '@/store/cashflowCharts';
import { goalsView } from '@/store/goals';
import { healthView } from '@/store/health';
import { insightsFor, OVERVIEW_INSIGHTS } from '@/store/insights';
import { overview } from '@/store/overview';
import { preferredPreset, previousAnalyticsPeriod, resolvePeriodChoice } from '@/store/periods';
import { currencyList } from '@/store/selectors';
import { spendingView } from '@/store/spending';
import { useDailySnapshots } from '@/store/useDailySnapshots';
import { wealthView } from '@/store/wealth';
import { useFinanceStore } from '@/store/useFinanceStore';
import { toDateKey } from '@/utils/dates';
import { timeAgoPhrase } from '@/utils/formatters';
import { priceSourceOf } from '@/utils/prices/fetchPrices';
import { runAction } from '@/utils/runAction';

type Section = AnalyticsSection;

const SECTIONS: { label: string; value: Section }[] = [
  { label: 'نظرة عامة', value: 'overview' },
  { label: 'الإنفاق', value: 'spending' },
  { label: 'الثروة', value: 'wealth' },
  { label: 'الأهداف', value: 'goals' },
  { label: 'المؤشرات', value: 'health' },
];
const isSection = (v: unknown): v is Section => SECTIONS.some((s) => s.value === v);

// "التحليلات": section chips on top, ONE period system for all (the pill + sheet of the Phase 1b periods; the preset is
// remembered, D6), one currency switch. «نظرة عامة» = store/overview.ts + the top insights (store/insights.ts, the full
// list on /insights); «الإنفاق» = store/spending.ts; «الثروة» = store/wealth.ts (the money map's by-country part moved
// there); «الأهداف» = store/goals.ts (the funds section moved there); «المؤشرات» = store/health.ts + the runway (moved
// there from «الثروة», same selector). Every number comes from pure selectors. `?section=` opens a chip (insights).
export default function AnalyticsScreen() {
  const state = useFinanceStore();
  const dailyStore = useDailySnapshots((s) => s.store);
  const params = useLocalSearchParams<{ section?: string }>();
  const [section, setSection] = useState<Section>(() => (isSection(params.section) ? params.section : 'overview'));
  // A new `?section=` (from /insights) switches the chip once; adjusting state while rendering, not in an effect.
  const [seenParam, setSeenParam] = useState(params.section);
  if (params.section !== seenParam) {
    setSeenParam(params.section);
    if (isSection(params.section)) setSection(params.section);
  }
  const [choice, setChoice] = useState<PeriodChoice>(() => ({ preset: preferredPreset(state), alignment: 'elapsed' }));
  const [sheet, setSheet] = useState<'period' | 'A' | null>(null);
  const [picked, setCurrency] = useState<string | null>(null);
  // «الإنفاق» only: include one-time expenses (on by default, like before), and a chosen period A.
  const [includeOneTime, setIncludeOneTime] = useState(true);
  const [choiceA, setChoiceA] = useState<PeriodChoice | null>(null);

  const currency = picked ?? state.settings.reportingCurrency;
  const today = toDateKey(new Date());
  const computed = useMemo(() => {
    if (!state.hasHydrated) return null;
    const now = new Date();
    const period = resolvePeriodChoice(state, choice, now);
    if (section === 'overview') {
      return {
        period,
        overview: overview(state, { period, alignment: choice.alignment, currency, now, dailyStore }),
        insights: insightsFor(state, { period, alignment: choice.alignment, currency, now, dailyStore }),
      };
    }
    if (section === 'health') {
      return { period, health: healthView(state, { period, alignment: choice.alignment, currency, now, dailyStore }), runway: analytics.runway(state, currency, now) };
    }
    if (section === 'wealth') return { period, wealth: wealthView(state, { period, currency, now, dailyStore }) };
    if (section === 'goals') return { period, goals: goalsView(state, { period, currency, now, dailyStore }) };
    const periodA = choiceA ? resolvePeriodChoice(state, choiceA, now) : previousAnalyticsPeriod(state, period);
    return {
      period,
      periodA,
      spending: spendingView(state, { period, alignment: choice.alignment, currency, includeOneTime, ...(choiceA ? { previous: periodA } : {}) }),
    };
    // Recomputed when the data, the choices, the currency or the day changes (the selectors are memoized below this).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.hasHydrated, state.transactions, state.accounts, state.holdings, state.liabilities, state.reservationMovements, state.unresolvedMovements, state.funds, state.settings, state.rateSnapshots, state.receivables, state.categories, state.netWorthSnapshots, state.monthlyPlans, state.recurringRules, section, choice, choiceA, currency, includeOneTime, dailyStore, today]);

  if (!state.hasHydrated || !computed) return <LoadingView />;
  const { period } = computed;

  const saveChoice = (next: PeriodChoice) => {
    setSheet(null);
    if (next.preset !== 'custom' && next.preset !== choice.preset) {
      runAction('تعذّر الحفظ', () => state.setAnalyticsPreferences({ period: next.preset }));
    }
    if (next.payCycleStart !== undefined) {
      runAction('تعذّر الحفظ', () => state.setAnalyticsPreferences({ payCycleStart: next.payCycleStart ?? null }));
    }
    const { payCycleStart: _saved, ...rest } = next;
    setChoice(rest);
  };
  const categoryOf = (id: string) => {
    const found = state.categories.find((c) => c.id === id);
    return { name: found?.name ?? '—', bucket: found?.bucket };
  };
  const drill = (measured: { from: string; to: string } | null, filter: analytics.DrillFilter, oneTime: boolean) => {
    if (!measured) return;
    const query: analytics.AnalyticsQuery = { period: { kind: 'custom', ...measured }, currency, includeOneTime: oneTime };
    router.push({ pathname: '/period-transactions', params: analytics.drillParams(query, filter) });
  };
  const names = {
    category: (id: string) => categoryOf(id).name,
    account: (id: string) => state.accounts.find((a) => a.id === id)?.name ?? '—',
  };
  const openAllInsights = () =>
    router.push({
      pathname: '/insights',
      params: { preset: choice.preset, alignment: choice.alignment, currency, ...(choice.custom ? { from: choice.custom.from, to: choice.custom.to } : {}) },
    });
  const currencies = currencyList(state);
  const header = (
    <View style={styles.header}>
      {/* One scrolling line: never wraps or truncates; the selected chip is scrolled into view (also from ?section=). */}
      <ChipScroller options={SECTIONS} value={section} onChange={setSection} accessibilityLabel="أقسام التحليلات" />
      <View style={styles.controls}>
        <View style={styles.flex}>
          <PeriodPill period={period} onPress={() => setSheet('period')} />
        </View>
        {currencies.length > 1 && (
          <View style={styles.currency}>
            <Segment<string> options={currencyOptions(currencies)} value={currency} onChange={setCurrency} />
          </View>
        )}
      </View>
      {section === 'overview' ? (
        <ChipRow>
          <Chip label="قارن وضعك المالي ⇄" onPress={() => router.push('/compare')} />
        </ChipRow>
      ) : section === 'spending' ? (
        <View style={styles.switchRow}>
          <AppText variant="caption" style={styles.flex}>
            اشمل المصاريف اللي لمرة واحدة
          </AppText>
          <Switch
            value={includeOneTime}
            onValueChange={setIncludeOneTime}
            trackColor={{ true: colors.primary600, false: colors.borderStrong }}
            thumbColor={colors.text}
            accessibilityLabel="اشمل المصاريف اللي لمرة واحدة"
          />
        </View>
      ) : null}
    </View>
  );
  const sheets = (
    <>
      {sheet === 'period' && (
        <PeriodSheet
          initial={choice}
          resolve={(c) => resolvePeriodChoice(state, c, new Date())}
          payCycleOverride={state.settings.payCycleStartOverride}
          onCancel={() => setSheet(null)}
          onSave={saveChoice}
        />
      )}
      {sheet === 'A' && (
        <PeriodSheet
          title="الفترة أ"
          initial={choiceA ?? { preset: 'lastMonth', alignment: choice.alignment }}
          resolve={(c) => resolvePeriodChoice(state, c, new Date())}
          showCycleStart={false}
          showAlignment={false}
          onCancel={() => setSheet(null)}
          onSave={(c) => {
            setChoiceA(c);
            setSheet(null);
          }}
        />
      )}
    </>
  );

  if (computed.overview) {
    const data = computed.overview;
    const openCard = (id: OverviewCardId) => {
      if (id === 'income' || id === 'expense') drill(data.comparison.current.measured, { type: id }, true);
      else router.push({ pathname: '/analytics-metric', params: { metric: id } });
    };
    // A tile opens its category's spending in the measured range; «باقي الفئات» = everything but the top ones.
    const openFootprint = (segment: FootprintSegment, topIds: string[]) =>
      drill(data.comparison.current.measured, segment.key === 'rest' ? { type: 'expense', excludeCategoryIds: topIds } : { type: 'expense', categoryIds: [segment.key] }, true);
    const pricesLine =
      data.endDate === today
        ? `الأسعار: ${timeAgoPhrase(state.settings.rates.updatedAt)} · ${priceSourceOf(state.settings) === 'auto' ? 'تلقائي' : 'يدوي'}`
        : null;
    return (
      <Screen scroll header={header} contentStyle={styles.content}>
        <OverviewSection
          data={data}
          currency={currency}
          trackingStart={state.settings.trackingStartDate}
          pricesLine={pricesLine}
          onOpenCard={openCard}
          category={categoryOf}
          onOpenFootprint={openFootprint}
        />
        <View>
          <SectionHeader title="ملاحظات" actionLabel={computed.insights!.length > 0 ? 'كلها' : undefined} onAction={openAllInsights} />
          <InsightList items={computed.insights!.slice(0, OVERVIEW_INSIGHTS)} names={names} currency={currency} onSection={setSection} />
          <InsightsMore total={computed.insights!.length} shown={OVERVIEW_INSIGHTS} />
        </View>
        {sheets}
      </Screen>
    );
  }

  if (computed.health) {
    return (
      <Screen scroll header={header} contentStyle={styles.content}>
        <HealthSection view={computed.health} runway={computed.runway!} period={period} currency={currency} />
        {sheets}
      </Screen>
    );
  }

  if (computed.wealth) {
    return (
      <Screen scroll header={header} contentStyle={styles.content}>
        <WealthSection
          view={computed.wealth}
          period={period}
          currency={currency}
          priceSource={priceSourceOf(state.settings)}
          accountName={(id) => state.accounts.find((a) => a.id === id)?.name ?? '—'}
          currencyName={currencyNameAr}
          onOpenAssets={() => router.push('/assets')}
        />
        {sheets}
      </Screen>
    );
  }

  if (computed.goals) {
    return (
      <Screen scroll header={header} contentStyle={styles.content}>
        <GoalsSection view={computed.goals} period={period} currency={currency} dailySince={dailyStore?.days[0]?.d ?? null} />
        {sheets}
      </Screen>
    );
  }

  // --- «الإنفاق» -----------------------------------------------------------------------------------------------------
  const view = computed.spending!;
  const measured = view.comparison.current.measured;
  // The sections kept from the old tab moved: the money map (by country) to «الثروة» (Phase 4), the funds to «الأهداف»
  // (Phase 5a), the notes to the Overview and /insights and the runway to «المؤشرات» (Phase 5b).

  return (
    <Screen scroll header={header} contentStyle={styles.content}>
      <SpendingSection
        view={view}
        currency={currency}
        context={{ trackingStart: state.settings.trackingStartDate, dailySince: dailyStore?.days[0]?.d ?? null }}
        category={categoryOf}
        accountName={(id) => state.accounts.find((a) => a.id === id)?.name ?? '—'}
        currencyName={currencyNameAr}
        periodA={computed.periodA ?? null}
        aChosen={choiceA !== null}
        onPickA={() => setSheet('A')}
        onResetA={() => setChoiceA(null)}
        onOpenCategories={(f) => drill(measured, { type: 'expense', ...f }, includeOneTime)}
        onOpenOneTime={() => drill(measured, { type: 'expense', oneTimeOnly: true }, includeOneTime)}
      />
      {sheets}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xxxl, gap: space.md },
  header: {
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.md,
    backgroundColor: colors.glassStrong,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.glassBorder,
  },
  controls: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: space.md },
  currency: { width: 112 },
  flex: { flex: 1 },
  switchRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: space.md },
});
