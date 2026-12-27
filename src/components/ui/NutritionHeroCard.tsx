import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, progressStatusColor, radius, spacing } from '@/lib/theme';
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
  const remaining = Math.round(calorieTarget) - Math.round(calories);
  const ringColor = progressStatusColor(caloriesProgress, { overIsBad: true });

  return (
    <LinearGradient colors={[colors.cardElevated, colors.card, '#121117']} style={styles.card}>
      <View style={styles.headerRow}>
        <LinearGradient colors={['#E8C988', colors.primary]} style={styles.iconBadge}>
          <Ionicons name="flame" size={20} color={colors.dark} />
        </LinearGradient>
        <Text style={styles.sectionTitle}>Kalorije danas</Text>
      </View>

      <View style={styles.ringWrap}>
        <CircularProgress progress={caloriesProgress} size={168} strokeWidth={14} color={ringColor} glow>
          <Text style={styles.ringValue}>{Math.round(calories)}</Text>
          <Text style={styles.ringGoal}>/ {Math.round(calorieTarget)} kcal</Text>
          <Text style={[styles.ringRemaining, { color: ringColor }]}>
            {remaining >= 0 ? `Preostalo ${remaining}` : `Preko za ${Math.abs(remaining)}`}
          </Text>
        </CircularProgress>
      </View>
      {note && <Text style={styles.note}>{note}</Text>}

      {macros.length > 0 && (
        <View style={styles.macroRow}>
          {macros.map((macro) => {
            const pct = macro.target > 0 ? macro.value / macro.target : 0;
            const macroColor = pct >= 0.9 ? colors.success : macro.color;
            return (
              <View key={macro.label} style={styles.macroCol}>
                <CircularProgress progress={pct} size={52} strokeWidth={6} color={macroColor} />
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
    borderRadius: radius.xl + 8,
    padding: spacing.xxl,
    gap: spacing.lg,
    alignItems: 'center',
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start' },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  ringWrap: { paddingVertical: spacing.sm },
  ringValue: { fontFamily: fonts.extrabold, fontSize: 40, color: colors.textPrimary, lineHeight: 44 },
  ringGoal: { fontFamily: fonts.medium, fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  ringRemaining: { fontFamily: fonts.semibold, fontSize: 12, color: colors.primary, marginTop: 6 },
  note: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, textAlign: 'center' },
  macroRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  macroCol: { alignItems: 'center', gap: spacing.xs + 1 },
  macroValue: { fontFamily: fonts.bold, fontSize: 12, color: colors.textPrimary },
  macroLabel: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textSecondary },
});
