import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme';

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
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={22} color={colors.primary} />
      </View>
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
  wrap: { alignItems: 'center', gap: 10, paddingVertical: 8 },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontSize: 13, color: colors.textMuted, textAlign: 'center', lineHeight: 18 },
  cta: {
    backgroundColor: colors.primaryTint,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  ctaText: { fontSize: 12, fontWeight: '700', color: colors.primary },
});
