import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '@/lib/theme';
import { CircularProgress } from '@/components/CircularProgress';

interface MacroRing {
  label: string;
  value: number;
  target: number;
  color: string;
}

/**
 * Glavna kartica Početne — kalorijski prsten + grafički prikaz proteina/masti u manjim prstenima,
 * umjesto tri odvojene kartice iste vizualne težine. Primа samo izračunate vrijednosti, ne mijenja
 * nijedan izračun — isti `totals`/`profile` podaci kao i dosad.
 */
export function NutritionHeroCard({
  calories,
  calorieTarget,
  macros,
  note,
}: {
  calories: number;
  calorieTarget: number;
  macros: MacroRing[];
  note?: string;
}) {
  const caloriesProgress = calorieTarget > 0 ? calories / calorieTarget : 0;

  return (
    <LinearGradient colors={[colors.card, '#15141A']} style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.headerCol}>
          <View style={styles.headerRow}>
            <Ionicons name="flame" size={18} color={colors.primary} />
            <Text style={styles.sectionTitle}>Kalorije</Text>
          </View>
          <Text style={styles.value}>
            {Math.round(calories)} <Text style={styles.valueGoal}>/ {Math.round(calorieTarget)} kcal</Text>
          </Text>
          {note && <Text style={styles.note}>{note}</Text>}
        </View>
        <CircularProgress progress={caloriesProgress} size={84} strokeWidth={9}>
          <Text style={styles.ringPct}>{Math.round(caloriesProgress * 100)}%</Text>
        </CircularProgress>
      </View>

      {macros.length > 0 && (
        <View style={styles.macroRow}>
          {macros.map((macro) => {
            const pct = macro.target > 0 ? macro.value / macro.target : 0;
            return (
              <View key={macro.label} style={styles.macroCol}>
                <CircularProgress progress={pct} size={52} strokeWidth={6} color={macro.color} />
                <Text style={styles.macroValue}>
                  {Math.round(macro.value)} / {Math.round(macro.target)} g
                </Text>
                <Text style={styles.macroLabel}>{macro.label}</Text>
              </View>
            );
          })}
        </View>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    padding: 20,
    gap: 16,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerCol: { flex: 1, gap: 4 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  value: { fontSize: 28, fontWeight: '800', color: colors.textPrimary },
  valueGoal: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  note: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  ringPct: { fontSize: 15, fontWeight: '800', color: colors.primary },
  macroRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  macroCol: { alignItems: 'center', gap: 5 },
  macroValue: { fontSize: 12, fontWeight: '800', color: colors.textPrimary },
  macroLabel: { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },
});
