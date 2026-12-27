import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, radius, spacing } from '@/lib/theme';

/** Jedinstven izgled za prazna stanja (umjesto samog teksta) — ikona + poruka + opcionalna akcija. */
export function EmptyState({
  icon,
  text,
  ctaLabel,
  onPressCta,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  ctaLabel?: string;
  onPressCta?: () => void;
}) {
  return (
    <View style={styles.wrap}>
      <LinearGradient colors={['#E8C988', colors.primary]} style={styles.iconCircle}>
        <Ionicons name={icon} size={24} color={colors.dark} />
      </LinearGradient>
      <Text style={styles.text}>{text}</Text>
      {ctaLabel && onPressCta && (
        <TouchableOpacity style={styles.cta} onPress={onPressCta}>
          <Text style={styles.ctaText}>{ctaLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, textAlign: 'center', lineHeight: 18 },
  cta: {
    backgroundColor: colors.primaryTint,
    borderRadius: radius.sm,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  ctaText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.primary },
});
