import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { InsightList, type AnalyticsSection } from '@/components/analytics/InsightList';
import { periodLine } from '@/components/analytics/overviewUi';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { LoadingView } from '@/components/ui/LoadingView';
import { Screen } from '@/components/ui/Screen';
import { space } from '@/constants/theme';
import type { Alignment } from '@/store/comparison';
import { insightsFor } from '@/store/insights';
import { isPeriodPreset, preferredPreset, resolvePeriodChoice } from '@/store/periods';
import { useDailySnapshots } from '@/store/useDailySnapshots';
import { useFinanceStore } from '@/store/useFinanceStore';

// Every insight of a period (the Overview shows the first OVERVIEW_INSIGHTS). The period, alignment and currency come
// from the Analytics screen; a section target goes back to that screen's chip.
export default function InsightsScreen() {
  const state = useFinanceStore();
  const dailyStore = useDailySnapshots((s) => s.store);
  const params = useLocalSearchParams<{ preset?: string; alignment?: string; currency?: string; from?: string; to?: string }>();
  const currency = params.currency ?? state.settings.reportingCurrency;
  const alignment: Alignment = params.alignment === 'full' ? 'full' : 'elapsed';
  const result = useMemo(() => {
    if (!state.hasHydrated) return null;
    const now = new Date();
    const preset = isPeriodPreset(params.preset) ? params.preset : preferredPreset(state);
    const period = resolvePeriodChoice(state, { preset, ...(preset === 'custom' && params.from && params.to ? { custom: { from: params.from, to: params.to } } : {}) }, now);
    return { period, items: insightsFor(state, { period, alignment, currency, now, dailyStore }) };
  }, [state, dailyStore, params.preset, params.from, params.to, alignment, currency]);

  if (!result) return <LoadingView />;
  const names = {
    category: (id: string) => state.categories.find((c) => c.id === id)?.name ?? '—',
    account: (id: string) => state.accounts.find((a) => a.id === id)?.name ?? '—',
  };
  const toSection = (section: AnalyticsSection) => router.navigate({ pathname: '/(tabs)/analytics', params: { section } });
  return (
    <Screen scroll edges={['bottom']} contentStyle={styles.content}>
      <Card variant="subtle">
        <AppText variant="secondary" color="textSecondary">
          {`الفترة: ${periodLine(result.period)}. الملاحظات بتطلع بس لما البيانات تكفي، ومترتبة من الأهم. ولا ملاحظة فيها نصيحة استثمار أو بتعمل حاجة لوحدها.`}
        </AppText>
      </Card>
      <View>
        <InsightList items={result.items} names={names} currency={currency} onSection={toSection} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md },
});
