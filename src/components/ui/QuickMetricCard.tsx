import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme';

/** Kompaktna kartica za sekundarne dnevne metrike (voda/san/kreatin) u redu od tri. */
export function QuickMetricCard({
  icon,
  value,
  meta,
  ctaLabel,
  onPressCta,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  meta?: string;
  ctaLabel?: string;
  onPressCta?: () => void;
}) {
  return (
    <View style={styles.card}>
      <Ionicons name={icon} size={17} color={colors.primary} />
      <Text style={styles.value}>{value}</Text>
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
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  value: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  meta: { fontSize: 11, color: colors.textSecondary },
  cta: {
    marginTop: 2,
    backgroundColor: colors.primaryTint,
    borderRadius: 10,
    paddingVertical: 7,
    alignItems: 'center',
  },
  ctaText: { fontSize: 11, fontWeight: '700', color: colors.primary },
});
