import { useState } from 'react';
import { Platform, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { BarChart } from 'react-native-chart-kit';
import type { CategoryExpenseTotal } from '../types';
import { toBarChartData } from '../utils/calculations';
import { useTheme } from '../theme';
import { CurrencyText } from './CurrencyText';
import { EmptyState } from './EmptyState';

export function BarChartCard({ totals }: { totals: CategoryExpenseTotal[] }) {
  const { colors, styles } = useTheme();
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const positive = totals.filter((item) => item.total > 0 && Number.isFinite(item.total));
  if (!positive.length) return <EmptyState title="No category totals yet" message="Your outflow comparison appears after the first transaction." />;
  const data = toBarChartData(positive);
  data.labels = positive.map((item, index) => `${index + 1}. ${item.category_name.length > 10 ? `${item.category_name.slice(0, 9)}…` : item.category_name}`);
  const width = Math.max(measuredWidth || windowWidth - 82, positive.length * 100 * Math.max(1, fontScale) + 90);
  return <View style={styles.card}>
    <Text style={styles.heading}>Category comparison</Text>
    <Text style={styles.muted}>Amounts in rupees. Swipe the chart sideways. Full names and exact totals are below; scroll vertically through the list.</Text>
    <View onLayout={(event) => setMeasuredWidth(event.nativeEvent.layout.width)}>
      <ScrollView horizontal showsHorizontalScrollIndicator accessibilityLabel="Category spending bar chart, scroll horizontally">
        <BarChart data={data} width={width} height={260} fromZero yAxisLabel="" yAxisSuffix="" showBarTops={false} segments={4}
          chartConfig={{ backgroundGradientFrom: colors.card, backgroundGradientTo: colors.card, color: () => colors.green, labelColor: () => colors.muted, decimalPlaces: 0, barPercentage: 0.6,
            fillShadowGradientFrom: colors.green, fillShadowGradientTo: colors.green, fillShadowGradientFromOpacity: 1, fillShadowGradientToOpacity: 1,
            // Both axes are unrotated: no pivot is needed. On web, SVG 15.16 converts
            // chart-kit's origin into an invalid React DOM `transform-origin` prop.
            // Label props override chart-kit's pivot without changing x/y or native SVG.
            propsForLabels: Platform.OS === 'web' ? { origin: undefined } : undefined,
            propsForBackgroundLines: { stroke: colors.border },
            formatYLabel: (value) => { const amount = Number(value); return amount >= 1_000_000 ? `${(amount / 1_000_000).toFixed(1)}m` : amount >= 1000 ? `${(amount / 1000).toFixed(1)}k` : String(Math.round(amount)); } }} />
      </ScrollView>
    </View>
    <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={{ paddingRight: 20 }} nestedScrollEnabled showsVerticalScrollIndicator accessibilityLabel="Bar chart category totals, scroll vertically">
      {positive.map((item, index) => <View key={item.category_id} style={[styles.row, { justifyContent: 'space-between' }]}>
        <Text style={[styles.text, { flex: 1 }]}>{index + 1}. {item.category_name}</Text><CurrencyText amount={item.total} style={{ fontSize: 14 }} />
      </View>)}
    </ScrollView>
  </View>;
}