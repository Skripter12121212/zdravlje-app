import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/lib/theme';
import { Card } from '@/components/ui/Card';
import { SectionHeader } from '@/components/ui/SectionHeader';

export interface WeeklySummaryStat {
  label: string;
  value: string;
}

/** Grid 2x3 kompaktnih statistika (zamjena za niz tekstualnih redova). */
export function WeeklySummaryCard({ title, stats }: { title: string; stats: WeeklySummaryStat[] }) {
  return (
    <Card>
      <SectionHeader title={title} />
      <View style={styles.grid}>
        {stats.map((stat) => (
          <View key={stat.label} style={styles.cell}>
            <Text style={styles.label}>{stat.label}</Text>
            <Text style={styles.value}>{stat.value}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.cardElevated,
    borderRadius: 14,
    padding: 12,
    gap: 3,
  },
  label: { fontSize: 11, color: colors.textSecondary },
  value: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
});
