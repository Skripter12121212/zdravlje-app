import { useEffect, useMemo, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getDailySummaries, type DaySummary } from '@/db/queries';
import { toDateStr } from '@/lib/date';
import { getDayStatus, type DayStatus } from '@/lib/dayStatus';
import type { Profile } from '@/lib/types';
import { colors } from '@/lib/theme';

const WEEKDAY_LABELS = ['Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub', 'Ned'];
const MONTH_LABELS = [
  'Siječanj', 'Veljača', 'Ožujak', 'Travanj', 'Svibanj', 'Lipanj',
  'Srpanj', 'Kolovoz', 'Rujan', 'Listopad', 'Studeni', 'Prosinac',
];

const STATUS_COLOR: Record<DayStatus, string | undefined> = {
  none: undefined,
  empty: 'rgba(224,87,76,0.22)',
  partial: 'rgba(224,149,74,0.25)',
  full: 'rgba(212,175,106,0.28)',
};
const LEGEND_DOT_COLOR: Record<Exclude<DayStatus, 'none'>, string> = {
  empty: colors.danger,
  partial: colors.warning,
  full: colors.primary,
};

interface Props {
  visible: boolean;
  selectedDate: string;
  profile: Profile;
  onSelect: (date: string) => void;
  onClose: () => void;
}

export function CalendarPicker({ visible, selectedDate, profile, onSelect, onClose }: Props) {
  if (!visible) return null;
  return (
    <CalendarPickerContent
      selectedDate={selectedDate}
      profile={profile}
      onSelect={onSelect}
      onClose={onClose}
    />
  );
}

function CalendarPickerContent({
  selectedDate,
  profile,
  onSelect,
  onClose,
}: Omit<Props, 'visible'>) {
  const db = useSQLiteContext();
  const [year, setYear] = useState(() => Number(selectedDate.split('-')[0]));
  const [month, setMonth] = useState(() => Number(selectedDate.split('-')[1]) - 1);
  const [summaries, setSummaries] = useState<Record<string, DaySummary>>({});

  useEffect(() => {
    const from = toDateStr(new Date(year, month, 1));
    const to = toDateStr(new Date(year, month + 1, 0));
    getDailySummaries(db, from, to).then(setSummaries);
  }, [db, year, month]);

  const weeks = useMemo(() => {
    const firstOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingBlanks = (firstOfMonth.getDay() + 6) % 7; // 0 = ponedjeljak

    const cells: (string | null)[] = Array(leadingBlanks).fill(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(toDateStr(new Date(year, month, d)));
    }
    while (cells.length % 7 !== 0) cells.push(null);

    const rows: (string | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [year, month]);

  function changeMonth(delta: number) {
    const next = new Date(year, month + delta, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
  }

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <SafeAreaView style={styles.sheet} edges={['bottom']}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => changeMonth(-1)}>
              <Ionicons name="chevron-back" size={22} color={colors.primary} />
            </TouchableOpacity>
            <Text style={styles.headerLabel}>
              {MONTH_LABELS[month]} {year}.
            </Text>
            <TouchableOpacity onPress={() => changeMonth(1)}>
              <Ionicons name="chevron-forward" size={22} color={colors.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.weekdayRow}>
            {WEEKDAY_LABELS.map((w) => (
              <Text key={w} style={styles.weekdayLabel}>{w}</Text>
            ))}
          </View>

          {weeks.map((row, i) => (
            <View key={i} style={styles.weekRow}>
              {row.map((date, j) => {
                if (!date) return <View key={j} style={styles.dayCell} />;
                const status = getDayStatus(date, profile, summaries[date]);
                const isSelected = date === selectedDate;
                return (
                  <TouchableOpacity
                    key={j}
                    style={[
                      styles.dayCell,
                      STATUS_COLOR[status] ? { backgroundColor: STATUS_COLOR[status] } : null,
                      isSelected && styles.dayCellSelected,
                    ]}
                    onPress={() => {
                      onSelect(date);
                      onClose();
                    }}
                  >
                    <Text style={[styles.dayText, isSelected && styles.dayTextSelected]}>
                      {Number(date.split('-')[2])}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}

          <View style={styles.legend}>
            <LegendItem color={LEGEND_DOT_COLOR.full} label="Cilj ispunjen" />
            <LegendItem color={LEGEND_DOT_COLOR.partial} label="Djelomično" />
            <LegendItem color={LEGEND_DOT_COLOR.empty} label="Ništa odrađeno" />
          </View>

          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeBtnText}>Zatvori</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  headerLabel: { fontSize: 17, fontWeight: '800', color: colors.textPrimary },
  weekdayRow: { flexDirection: 'row', marginBottom: 4 },
  weekdayLabel: { flex: 1, textAlign: 'center', fontSize: 12, color: colors.textSecondary, fontWeight: '600' },
  weekRow: { flexDirection: 'row' },
  dayCell: {
    flex: 1,
    aspectRatio: 1,
    margin: 2,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellSelected: { borderWidth: 2, borderColor: colors.primary },
  dayText: { fontSize: 14, color: colors.textPrimary, fontWeight: '600' },
  dayTextSelected: { color: colors.primary, fontWeight: '800' },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontSize: 11, color: colors.textMuted },
  closeBtn: { paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  closeBtnText: { color: colors.primary, fontWeight: '700' },
});
