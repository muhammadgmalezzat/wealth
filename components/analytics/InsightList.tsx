import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { InsightCard } from '@/components/ui/InsightCard';
import { space } from '@/constants/theme';
import * as analytics from '@/store/analytics';
import type { InsightItem, InsightTarget } from '@/store/insights';

import { EmptyNote } from './common';
import { insightCopy, periodText, type InsightNames } from './insightsUi';

export type AnalyticsSection = 'overview' | 'spending' | 'wealth' | 'goals' | 'health';

// Where an insight opens. Only screens: never an action on the data.
export function openInsightTarget(target: InsightTarget, currency: string, goToSection: (section: AnalyticsSection) => void) {
  switch (target.type) {
    case 'drill': {
      const query: analytics.AnalyticsQuery = { period: { kind: 'custom', from: target.from, to: target.to }, currency, includeOneTime: true };
      const filter: analytics.DrillFilter = { type: 'expense', ...(target.categoryIds ? { categoryIds: target.categoryIds } : {}), ...(target.oneTimeOnly ? { oneTimeOnly: true } : {}) };
      router.push({ pathname: '/period-transactions', params: analytics.drillParams(query, filter) });
      return;
    }
    case 'fund':
      router.push({ pathname: '/fund/[id]', params: { id: target.fundId } });
      return;
    case 'plan':
      router.navigate('/(tabs)/plan');
      return;
    case 'recurring':
      router.push('/recurring');
      return;
    case 'section':
      goToSection(target.section);
  }
}

// The insights (the restyled «ملاحظات»): headline with its numbers, the period, the explanation, the screen it opens.
export function InsightList({
  items,
  names,
  currency,
  onSection,
  empty = 'مفيش ملاحظات للفترة دي.',
}: {
  items: InsightItem[];
  names: InsightNames;
  currency: string;
  onSection: (section: AnalyticsSection) => void;
  empty?: string;
}) {
  if (items.length === 0) return <EmptyNote>{empty}</EmptyNote>;
  return (
    <View style={styles.wrap}>
      {items.map((item) => {
        const copy = insightCopy(item, names);
        return (
          <InsightCard
            key={item.key}
            tone={item.tone === 'attention' ? 'attention' : 'ok'}
            icon={item.tone === 'neutral' ? 'info-outline' : undefined}
            title={copy.headline}
            message={`${copy.explanation}\n${periodText(item)}`}
            actionLabel={copy.action ?? 'التفاصيل'}
            onAction={() => openInsightTarget(item.target, currency, onSection)}
          />
        );
      })}
    </View>
  );
}

// The line under the Overview's top insights.
export function InsightsMore({ total, shown }: { total: number; shown: number }) {
  if (total <= shown) return null;
  return (
    <Card variant="subtle">
      <AppText variant="secondary" color="textSecondary">{`فيه ${total - shown} ${total - shown === 1 ? 'ملاحظة تانية' : 'ملاحظات تانية'}.`}</AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
});
