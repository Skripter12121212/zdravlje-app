import { useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { toDateStr, todayStr } from '@/lib/date';
import { colors } from '@/lib/theme';

const WEEKDAY_LABELS = ['Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub', 'Ned'];
const MONTH_LABELS = [
  'Siječanj', 'Veljača', 'Ožujak', 'Travanj', 'Svibanj', 'Lipanj',
  'Srpanj', 'Kolovoz', 'Rujan', 'Listopad', 'Studeni', 'Prosinac',
];

interface Props {
  visible: boolean;
  /** Trenutno odabrani datum ('GGGG-MM-DD'), ili null ako još nije odabran. */
  selectedDate: string | null;
  /** Najraniji datum koji se smije odabrati (uključivo) - zadano sutra, jer ciljni datum mora biti u budućnosti. */
  minDate?: string;
  onSelect: (date: string) => void;
  onClose: () => void;
}

/** Jednostavan kalendar za biranje BUDUĆEG datuma (ciljni datum) - bez statusa aktivnosti po danu. */
export function FutureDatePicker({ visible, selectedDate, minDate, onSelect, onClose }: Props) {
  if (!visible) return null;
  return (
    <FutureDatePickerContent
      selectedDate={selectedDate}
      minDate={minDate ?? todayStr()}
      onSelect={onSelect}
      onClose={onClose}
    />
  );
}

function FutureDatePickerContent({
  selectedDate,
  minDate,
  onSelect,
  onClose,
}: Omit<Props, 'visible' | 'minDate'> & { minDate: string }) {
  const initial = selectedDate && selectedDate >= minDate ? selectedDate : minDate;
  const [year, setYear] = useState(() => Number(initial.split('-')[0]));
  const [month, setMonth] = useState(() => Number(initial.split('-')[1]) - 1);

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
                const disabled = date < minDate;
                const isSelected = date === selectedDate;
                return (
                  <TouchableOpacity
                    key={j}
                    style={[styles.dayCell, isSelected && styles.dayCellSelected]}
                    disabled={disabled}
                    onPress={() => {
                      onSelect(date);
                      onClose();
                    }}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        disabled && styles.dayTextDisabled,
                        isSelected && styles.dayTextSelected,
                      ]}
                    >
                      {Number(date.split('-')[2])}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}

          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeBtnText}>Zatvori</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </View>
    </Modal>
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
  dayCellSelected: { backgroundColor: colors.primary },
  dayText: { fontSize: 14, color: colors.textPrimary, fontWeight: '600' },
  dayTextDisabled: { color: colors.textMuted, opacity: 0.4 },
  dayTextSelected: { color: colors.dark, fontWeight: '800' },
  closeBtn: { paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  closeBtnText: { color: colors.primary, fontWeight: '700' },
});
