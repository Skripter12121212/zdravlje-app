import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, radius, spacing } from '@/lib/theme';

/** Kompaktna kartica za sekundarne dnevne metrike (voda/san/kreatin) u redu od tri. */
export function QuickMetricCard({
  icon,
  value,
  valueColor,
  meta,
  ctaLabel,
  onPressCta,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  valueColor?: string;
  meta?: string;
  ctaLabel?: string;
  onPressCta?: () => void;
}) {
  return (
    <View style={styles.card}>
      <LinearGradient colors={['#E8C988', colors.primary]} style={styles.iconBadge}>
        <Ionicons name={icon} size={17} color={colors.dark} />
      </LinearGradient>
      <Text style={[styles.value, valueColor && { color: valueColor }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {meta && <Text style={styles.meta}>{meta}</Text>}
      {ctaLabel && onPressCta && (
        <TouchableOpacity style={styles.cta} onPress={onPressCta}>
          <Text style={styles.ctaText}>{ctaLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg + 2,
    padding: spacing.lg,
    gap: spacing.xs + 2,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  value: { fontFamily: fonts.extrabold, fontSize: 21, color: colors.textPrimary },
  meta: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  cta: {
    marginTop: 2,
    backgroundColor: colors.primaryTint,
    borderRadius: radius.sm,
    paddingVertical: 7,
    alignItems: 'center',
  },
  ctaText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.primary },
});
