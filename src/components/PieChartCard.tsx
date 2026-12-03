import { useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { PieChart } from 'react-native-chart-kit';
import type { CategoryExpenseTotal } from '../types';
import { toPieChartData } from '../utils/calculations';
import { useTheme } from '../theme';
import { CurrencyText } from './CurrencyText';
import { EmptyState } from './EmptyState';

export function PieChartCard({ totals }: { totals: CategoryExpenseTotal[] }) {
  const { colors, styles } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const width = Math.max(1, Math.min(measuredWidth || windowWidth - 82, windowWidth));
  const positive = totals.filter((item) => item.total > 0 && Number.isFinite(item.total));
  const data = toPieChartData(positive, colors.chart, colors.muted);
  const sum = data.reduce((value, item) => value + item.amount, 0);
  if (!data.length || sum <= 0) return <EmptyState title="No outflow to chart" message="Add a transaction in this month to see your category breakdown." />;
  return <View style={styles.card}>
    <Text style={styles.heading}>Where your money goes</Text>
    <Text style={styles.muted}>Share of this month's outflow · expenses + investments</Text>
    <View onLayout={(event) => setMeasuredWidth(event.nativeEvent.layout.width)} accessible accessibilityLabel="Spending distribution pie chart. Category amounts and percentages follow below.">
      <PieChart data={data} width={width} height={220} accessor="amount" backgroundColor="transparent" paddingLeft="0" center={[width / 4, 0]}
        hasLegend={false} chartConfig={{ color: () => colors.green }} />
    </View>
    <Text style={styles.muted}>Category breakdown · scroll vertically</Text>
    <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={{ paddingRight: 20 }} nestedScrollEnabled showsVerticalScrollIndicator accessibilityLabel="Pie chart category breakdown, scroll vertically">
      {data.map((item, index) => <View key={positive[index].category_id} style={[styles.row, { flexWrap: 'nowrap', alignItems: 'flex-start', marginRight: 4 }]}>
        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: item.color, marginTop: 5 }} />
        <View style={{ flex: 1 }}><Text style={styles.text}>{item.name}</Text><Text style={styles.muted}>{(item.amount / sum * 100).toFixed(1)}%</Text></View>
        <CurrencyText amount={item.amount} style={{ fontSize: 14, flexShrink: 1 }} />
      </View>)}
    </ScrollView>
  </View>;
}