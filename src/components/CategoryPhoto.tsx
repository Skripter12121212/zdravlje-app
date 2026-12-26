import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '@/lib/theme';

/**
 * Fotografija po kategoriji jela/vježbe. Dok korisnik ne doda svoju fotografiju za tu kategoriju
 * (tap → birač slika iz galerije), prikazuje se elegantan gradijent s ikonom umjesto slomljene
 * slike — nikad ne pretpostavljamo da fotka postoji.
 */
export function CategoryPhoto({
  uri,
  icon,
  label,
  size = 56,
  onPress,
  editable = true,
}: {
  uri?: string;
  icon: keyof typeof Ionicons.glyphMap;
  label?: string;
  size?: number;
  onPress?: () => void;
  editable?: boolean;
}) {
  const radius = Math.round(size * 0.28);

  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.7 : 1}
      onPress={onPress}
      disabled={!onPress}
      accessibilityLabel={label}
      style={[styles.wrap, { width: size, height: size, borderRadius: radius }]}
    >
      {uri ? (
        <Image source={{ uri }} style={[styles.image, { borderRadius: radius }]} />
      ) : (
        <LinearGradient
          colors={[colors.cardElevated, '#0B0B0D']}
          style={[styles.gradient, { borderRadius: radius }]}
        >
          <Ionicons name={icon} size={Math.round(size * 0.4)} color={colors.primary} />
        </LinearGradient>
      )}
      {editable && onPress && (
        <View style={styles.badge}>
          <Ionicons name="camera" size={Math.max(10, Math.round(size * 0.2))} color={colors.dark} />
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'visible' },
  image: { width: '100%', height: '100%' },
  gradient: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
});
