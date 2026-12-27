import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, radius, spacing } from '@/lib/theme';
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
    borderRadius: radius.xl + 4,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  headerCol: { flex: 1, gap: spacing.xs },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  sectionTitle: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  value: { fontFamily: fonts.extrabold, fontSize: 30, color: colors.textPrimary },
  valueGoal: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
  note: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  ringPct: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.primary },
  macroRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: spacing.md + 2,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  macroCol: { alignItems: 'center', gap: spacing.xs + 1 },
  macroValue: { fontFamily: fonts.bold, fontSize: 12, color: colors.textPrimary },
  macroLabel: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textSecondary },
});
