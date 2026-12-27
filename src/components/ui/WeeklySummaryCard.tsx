import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '@/lib/theme';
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  cell: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md + 2,
    padding: spacing.md,
    gap: 3,
  },
  label: { fontFamily: fonts.medium, fontSize: 11, color: colors.textSecondary },
  value: { fontFamily: fonts.extrabold, fontSize: 17, color: colors.textPrimary },
});
