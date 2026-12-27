import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, radius, spacing } from '@/lib/theme';
import { resolveCategoryPhotoSource } from '@/lib/categoryPhotoSource';

/**
 * Kartica vježbe s velikom fotografijom preko cijele širine (umjesto malog 68px kvadrata uz
 * tekst) — fotografija je glavni vizualni element, ne sitna minijatura. Dijeli se između Početne
 * (prikaz dana) i Treninga (lista rasporeda). Fotografija dolazi iz istog CategoryPhoto sustava.
 */
export function ExerciseMediaCard({
  name,
  meta,
  photoUri,
  photoCategoryId,
  onPressPhoto,
  onPress,
  actionLabel,
  onPressAction,
}: {
  name: string;
  meta: string;
  photoUri?: string;
  photoCategoryId?: string;
  onPressPhoto: () => void;
  onPress?: () => void;
  actionLabel?: string;
  onPressAction?: () => void;
}) {
  const Wrapper = onPress ? TouchableOpacity : View;
  const source = resolveCategoryPhotoSource({ uri: photoUri, categoryId: photoCategoryId, kind: 'vjezba' });

  return (
    <View style={styles.card}>
      <Wrapper style={styles.imageWrap} {...(onPress ? { onPress, activeOpacity: 0.85 } : {})}>
        {source ? (
          <Image source={source} style={styles.image} />
        ) : (
          <LinearGradient colors={[colors.cardElevated, '#0B0B0D']} style={styles.imagePlaceholder}>
            <Ionicons name="barbell" size={36} color={colors.primary} />
          </LinearGradient>
        )}
        <TouchableOpacity style={styles.editBadge} onPress={onPressPhoto} hitSlop={8}>
          <Ionicons name="camera" size={14} color={colors.dark} />
        </TouchableOpacity>
      </Wrapper>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{name}</Text>
          {actionLabel && onPressAction && (
            <TouchableOpacity onPress={onPressAction}>
              <Text style={styles.action}>{actionLabel}</Text>
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.meta}>{meta}</Text>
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
  action: { fontFamily: fonts.semibold, color: colors.primary, fontSize: 12 },
});
