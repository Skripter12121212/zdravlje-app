import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, radius, spacing } from '@/lib/theme';
import { resolveCategoryPhotoSource } from '@/lib/categoryPhotoSource';

/**
 * Kartica obroka s velikom fotografijom preko cijele širine (umjesto malog 68px kvadrata uz
 * tekst) — fotografija je glavni vizualni element, ne sitna minijatura. Fotografija i dalje dolazi
 * iz istog CategoryPhoto sustava — ovo je samo veći, vizualno istaknutiji prikaz istih podataka.
 */
export function MealPhotoCard({
  name,
  meta,
  warning,
  photoUri,
  photoCategoryId,
  photoIcon,
  onPressPhoto,
  onDelete,
}: {
  name: string;
  meta: string;
  warning?: string;
  photoUri?: string;
  photoCategoryId?: string;
  photoIcon: keyof typeof Ionicons.glyphMap;
  onPressPhoto: () => void;
  onDelete?: () => void;
}) {
  const source = resolveCategoryPhotoSource({ uri: photoUri, categoryId: photoCategoryId, kind: 'obrok' });

  return (
    <View style={styles.card}>
      <View style={styles.imageWrap}>
        {source ? (
          <Image source={source} style={styles.image} />
        ) : (
          <LinearGradient colors={[colors.cardElevated, '#0B0B0D']} style={styles.imagePlaceholder}>
            <Ionicons name={photoIcon} size={36} color={colors.primary} />
          </LinearGradient>
        )}
        <TouchableOpacity style={styles.editBadge} onPress={onPressPhoto} hitSlop={8}>
          <Ionicons name="camera" size={14} color={colors.dark} />
        </TouchableOpacity>
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{name}</Text>
          {onDelete && (
            <TouchableOpacity onPress={onDelete}>
              <Text style={styles.delete}>Obriši</Text>
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.meta}>{meta}</Text>
        {warning && <Text style={styles.warning}>{warning}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  imageWrap: { width: '100%', aspectRatio: 16 / 9 },
  image: { width: '100%', height: '100%' },
  imagePlaceholder: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  editBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.dark,
  },
  body: { padding: spacing.md + 2, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, color: colors.textPrimary },
  meta: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  warning: { fontFamily: fonts.semibold, fontSize: 11, color: colors.danger, marginTop: 2 },
  delete: { fontFamily: fonts.medium, color: colors.danger, fontSize: 12 },
});
