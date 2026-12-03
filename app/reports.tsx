import { useCallback, useState } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as FileSystem from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { getExpensesByMonth, getExpensesGroupedByCategory, getMonthlyOutflowTotals, getExpenseSourceTotalsByMonth } from '../src/database/expenseRepository';
import { formatCurrency } from '../src/utils/currency';
import { createMonthlyReportCsv, createMonthlyReportHtml } from '../src/utils/monthlyReport';
import { showMessage } from '../src/utils/dialogs';
import { getMonthLabel } from '../src/utils/date';
import { useSelectedMonth } from '../src/hooks/SelectedMonth';
import { useFocusData } from '../src/hooks/useFocusData';
import { useTheme } from '../src/theme';
import { Screen, LoadState } from '../src/components/Screen';
import { Button } from '../src/components/Button';
import { MonthSelector } from '../src/components/MonthSelector';
import { SummaryCard } from '../src/components/SummaryCard';
import { EmptyState } from '../src/components/EmptyState';
import { PieChartCard } from '../src/components/PieChartCard';
import { BarChartCard } from '../src/components/BarChartCard';

export default function ReportsScreen() {
  const { colors, styles } = useTheme();
  const router = useRouter();
  const { selectedMonth } = useSelectedMonth();
  const [exportOptionsVisible, setExportOptionsVisible] = useState(false);
  const [exporting, setExporting] = useState(false);
  const load = useCallback(async () => {
    const [grouped, total, sources] = await Promise.all([getExpensesGroupedByCategory(selectedMonth), getMonthlyOutflowTotals(selectedMonth), getExpenseSourceTotalsByMonth(selectedMonth)]);
    const totals = grouped.map((item) => ({ ...item, category_name: `${item.category_name} · ${item.category_type === 'investment' ? 'Investment' : 'Expense'}` }));
    return { totals, total, sources };
  }, [selectedMonth]);
  const { data, loading, error, reload } = useFocusData(load);
  const exportReport = async (format: 'pdf' | 'csv') => {
    // Open synchronously from the press event so browser popup blockers allow the
    // generated, local-only HTML report to print as a complete multi-page PDF.
    const printWindow = format === 'pdf' && Platform.OS === 'web' ? window.open('', '_blank') : null;
    if (format === 'pdf' && Platform.OS === 'web' && !printWindow) {
      showMessage('Allow pop-ups to print', 'Allow pop-ups for this local app, then choose PDF again.');
      return;
    }
    setExportOptionsVisible(false);
    setExporting(true);
    try {
      const [expenses, total, sources] = await Promise.all([
        getExpensesByMonth(selectedMonth), getMonthlyOutflowTotals(selectedMonth), getExpenseSourceTotalsByMonth(selectedMonth),
      ]);
      const report = { monthKey: selectedMonth, expenses, total, sources };
      const filename = `hishob-book-${selectedMonth}-report`;

      if (format === 'pdf') {
        const html = createMonthlyReportHtml(report);
        if (Platform.OS === 'web') {
          if (!printWindow) throw new Error('Could not open the report print window.');
          printWindow.onload = () => {
            printWindow.focus();
            printWindow.print();
          };
          printWindow.document.open();
          printWindow.document.write(html);
          printWindow.document.close();
        } else {
          const { uri } = await Print.printToFileAsync({ html });
          await Sharing.shareAsync(uri, { dialogTitle: `Hishob Book ${selectedMonth} PDF`, mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
        }
      } else {
        const csv = createMonthlyReportCsv(report);
        if (Platform.OS === 'web') {
          const file = new Blob([csv], { type: 'text/csv;charset=utf-8' });
          const url = URL.createObjectURL(file);
          const link = document.createElement('a');
          link.href = url;
          link.download = `${filename}.csv`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 0);
        } else {
          const file = new FileSystem.File(FileSystem.Paths.cache, `${filename}.csv`);
          file.create({ overwrite: true });
          await file.write(csv);
          await Sharing.shareAsync(file.uri, { dialogTitle: `Hishob Book ${selectedMonth} CSV`, mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' });
        }
      }
    } catch {
      showMessage('Report export failed', 'Could not create this report. Your local ledger was not changed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  return <Screen onRefresh={reload} refreshing={loading}>
    <Text style={styles.title}>See the bigger picture.</Text><Text style={styles.muted}>Small habits, clear patterns. A breakdown of your selected month.</Text>
    <MonthSelector /><LoadState loading={loading} error={error} onRetry={reload} />
    <View style={styles.card}>
      <Text style={styles.heading}>Download report</Text>
      <Text style={styles.muted}>Export every transaction for {getMonthLabel(selectedMonth)}. Excel-compatible CSV is best for filtering and sorting; PDF is ready to print or share.</Text>
      <Button title={exporting ? 'Preparing report…' : 'Download report'} disabled={exporting} onPress={() => setExportOptionsVisible(true)} />
    </View>
    <Modal visible={exportOptionsVisible} transparent animationType="fade" onRequestClose={() => setExportOptionsVisible(false)}>
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.45)' }}>
        <View accessibilityViewIsModal style={[styles.card, { backgroundColor: colors.card }]}>
          <Text style={styles.heading}>Choose a format</Text>
          <Text style={styles.muted}>Report month: {getMonthLabel(selectedMonth)}</Text>
          <Button title="Excel-compatible CSV (.csv) · filter and sort" onPress={() => void exportReport('csv')} />
          <Button title="PDF · print or share" variant="secondary" onPress={() => void exportReport('pdf')} />
          <Pressable accessibilityRole="button" onPress={() => setExportOptionsVisible(false)} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={styles.muted}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
    {data && <>
      <SummaryCard title="Total monthly outflow · both sources" amount={data.total.grand_total} hint="Grand total = expenses + investments">
        <Text style={styles.text}>Expenses: {formatCurrency(data.total.expenses)}</Text>
        <Text style={styles.text}>Investments: {formatCurrency(data.total.investments)}</Text>
      </SummaryCard>
      <Text style={styles.text}>Salary outflow: {formatCurrency(data.sources.salary)}</Text>
      <Text style={styles.text}>Amazon Pay outflow: {formatCurrency(data.sources.amazon_pay)}</Text>
      <Text style={styles.muted}>Category charts include expenses and investments from both payment sources.</Text>
      {data.totals.some((item) => Number.isFinite(item.total) && item.total > 0) ? <><PieChartCard totals={data.totals} /><BarChartCard totals={data.totals} /></> :
        <EmptyState title="Your story starts here" message="No outflow recorded for this month. Add a transaction to see charts and category totals." action="Add transaction" onAction={() => router.push('/add-expense')} />}
    </>}
  </Screen>;
}