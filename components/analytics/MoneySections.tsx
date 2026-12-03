import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { formatMoney } from '@/components/ui/formatMoney';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { MetricGroup } from '@/components/ui/MetricGroup';
import { Money } from '@/components/ui/Money';
import { countryName } from '@/constants/countries';
import { currencyNameAr } from '@/constants/currencies';
import { space } from '@/constants/theme';
import type { DisplayCurrency, MoneyMap, Runway } from '@/store/analytics';
import type { CurrencyCode } from '@/store/types';

import { compactNumber, runwayPhrase } from './analyticsUi';
import { EmptyNote, NOT_ENOUGH_DATA } from './common';

// The funds section («الصناديق») moved to «الأهداف» (Phase 5a, GoalsSection) as its cards; the notes («ملاحظات») became
// InsightList (Phase 5b, store/insights.ts). The runway is shown on «المؤشرات» (Phase 5b).

// «حسب البلد» (moved from «الإنفاق»'s «خريطة فلوسك» to «الثروة», Phase 4): cash, gold and currency holdings per
// country, from moneyMap's byLocation (the same numbers as before). Its liquid-by-currency and gold-by-karat parts are
// now «العملات» and «الذهب» on «الثروة» (store/wealth.ts, the same values). Current valuations, today's rates.
export function LocationSection({ rows, currency }: { rows: MoneyMap['byLocation']; currency: DisplayCurrency }) {
  if (rows.length === 0) return <EmptyNote>لسه مفيش أصول متسجّلة.</EmptyNote>;
  return (
    <ListGroup>
      {rows.map((l) => (
        <ListRow
          key={l.location}
          title={countryName(l.location)}
          subtitle={`كاش ${compactNumber(l.cash)} · ذهب ${compactNumber(l.gold)} · عملات ${compactNumber(l.currencies)}`}
          subtitleLines={1}
          trailing={<Money amount={l.total} currency={currency} size="row" align="left" />}
        />
      ))}
    </ListGroup>
  );
}

// How many months the money lasts at the average essentials of the last completed months.
export function RunwaySection({ runway, currency }: { runway: Runway; currency: DisplayCurrency }) {
  if (runway.monthsObserved === 0) return <EmptyNote>{NOT_ENOUGH_DATA} من الأساسيات</EmptyNote>;
  const named = (c: CurrencyCode) => currencyNameAr(c);
  return (
    <View style={styles.wrap}>
      <MetricGroup
        metrics={[
          { label: 'فلوس بدون وظيفة', value: <AppText variant="moneyRow" align="center">{runwayPhrase(runway.unassigned.months)}</AppText> },
          { label: 'كل السيولة', value: <AppText variant="moneyRow" align="center">{runwayPhrase(runway.liquid.months)}</AppText> },
        ]}
      />
      <AppText variant="secondary" color="textSecondary">
        على متوسط أساسيات {formatMoney(runway.avgEssentials, currency)} في الشهر (آخر {runway.monthsObserved === 1 ? 'شهر' : `${runway.monthsObserved} شهور`}، من غير المصاريف اللي لمرة واحدة).
      </AppText>
      {runway.perCurrency.length > 1 && (
        <ListGroup>
          {runway.perCurrency.map((c) => (
            <ListRow
              key={c.currency}
              title={named(c.currency)}
              subtitle={
                c.avgEssentials > 0
                  ? `الأساسيات: ${formatMoney(c.avgEssentials, c.currency)} في الشهر`
                  : 'مفيش أساسيات بالعملة دي'
              }
              subtitleLines={1}
              trailing={
                <View style={styles.runwayNumbers}>
                  <AppText variant="bodyStrong" align="left">{runwayPhrase(c.liquidMonths)}</AppText>
                  <AppText variant="caption" color="textSecondary" align="left">
                    بدون وظيفة: {runwayPhrase(c.unassignedMonths)}
                  </AppText>
                </View>
              }
            />
          ))}
        </ListGroup>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  runwayNumbers: { alignItems: 'flex-start' },
});
