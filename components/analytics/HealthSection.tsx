import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { colors, opacity, space } from '@/constants/theme';
import type { Runway } from '@/store/analytics';
import type { HealthView, Indicator } from '@/store/health';
import type { AnalyticsPeriod } from '@/store/periods';

import { changeText, dataText, EXPLAIN, HIDDEN_TEXT, INDICATOR_TITLES, missingText, valueText } from './healthUi';
import { RunwaySection } from './MoneySections';
import { periodLine, rateText } from './overviewUi';

// «المؤشرات» (Phase 5b): one card per indicator the data supports (no composite score), each with its change from the
// previous period and «إزاي اتحسب». Then «فلوسك تكفي لحد إمتى» (moved here from «الثروة», unchanged). Numbers from
// store/health.ts and the runway selector.
export function HealthSection({ view, runway, period, currency }: { view: HealthView; runway: Runway; period: AnalyticsPeriod; currency: string }) {
  const shown = view.indicators.filter((i) => !i.hidden);
  const hidden = view.indicators.filter((i) => i.hidden);
  return (
    <View style={styles.wrap}>
      <Card variant="subtle">
        <AppText variant="secondary" color="textSecondary">
          {`كل مؤشر لوحده، من غير درجة مجمّعة. الأرقام بتوصف وضعك ومفيش رقم فيها قاعدة لازم توصلها. الفترة: ${periodLine(period)}.`}
        </AppText>
      </Card>
      {shown.map((ind) => (
        <IndicatorCard key={ind.id} ind={ind} currency={currency} />
      ))}
      {hidden.length > 0 && (
        <Card variant="subtle" style={styles.card}>
          {hidden.map((ind) => (
            <AppText key={ind.id} variant="caption" color="textSecondary">
              {HIDDEN_TEXT[ind.hidden!]}
            </AppText>
          ))}
        </Card>
      )}
      <View>
        <SectionHeader title="فلوسك تكفي لحد إمتى" />
        <RunwaySection runway={runway} currency={currency} />
      </View>
    </View>
  );
}

function IndicatorCard({ ind, currency }: { ind: Indicator; currency: string }) {
  const [open, setOpen] = useState(false);
  const explain = EXPLAIN[ind.id];
  const hasValue = ind.value.value !== null;
  return (
    <Card style={styles.card}>
      <AppText variant="caption" color="textSecondary">
        {INDICATOR_TITLES[ind.id]}
      </AppText>
      <AppText variant="moneyRow">{hasValue ? valueText(ind) : '—'}</AppText>
      {!hasValue && (
        <AppText variant="caption" color="textMuted">
          {missingText(ind)}
        </AppText>
      )}
      {ind.second && ind.second.value !== null && (
        <AppText variant="caption" color="textSecondary">
          {`من غير المصاريف اللي من صناديق: ${rateText(ind.second.value)}`}
        </AppText>
      )}
      <AppText variant="caption" color="textSecondary">
        {changeText(ind)}
      </AppText>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.toggle, pressed && { opacity: opacity.pressed }]}>
        <AppText variant="secondary" color="primary800">
          إزاي اتحسب
        </AppText>
        <MaterialIcons name={open ? 'expand-less' : 'expand-more'} size={20} color={colors.primary800} />
      </Pressable>
      {open && (
        <View style={styles.explain}>
          <Line label="بيقيس إيه" text={explain.measures} />
          <Line label="المعادلة" text={explain.formula} />
          <Line label="البيانات" text={dataText(ind, currency)} />
          <Line label="ليه مهم" text={explain.why} />
        </View>
      )}
    </Card>
  );
}

function Line({ label, text }: { label: string; text: string }) {
  return (
    <AppText variant="caption" color="textSecondary">
      <AppText variant="caption" color="text">{`${label}: `}</AppText>
      {text}
    </AppText>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  card: { gap: space.xs },
  toggle: { flexDirection: 'row-reverse', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start', paddingVertical: space.xxs },
  explain: { gap: space.xs },
});
