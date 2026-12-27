import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '@/lib/theme';
import { CategoryPhoto } from '@/components/CategoryPhoto';

/**
 * Redak obroka s većom, fotografijski dominantnom karticom (zamjena za tanki tekstualni redak s
 * malom 44px minijaturom). Fotografija i dalje dolazi iz istog `CategoryPhoto`/`category_photos`
 * sustava — ovo je samo veći, vizualno istaknutiji prikaz istih podataka.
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
  photoSize = 68,
}: {
  name: string;
  meta: string;
  warning?: string;
  photoUri?: string;
  photoCategoryId?: string;
  photoIcon: keyof typeof Ionicons.glyphMap;
  onPressPhoto: () => void;
  onDelete?: () => void;
  photoSize?: number;
}) {
  return (
    <View style={styles.row}>
      <CategoryPhoto
        uri={photoUri}
        categoryId={photoCategoryId}
        kind="obrok"
        icon={photoIcon}
        label={name}
        size={photoSize}
        onPress={onPressPhoto}
      />
      <View style={styles.main}>
        <Text style={styles.title}>{name}</Text>
        <Text style={styles.meta}>{meta}</Text>
        {warning && <Text style={styles.warning}>{warning}</Text>}
      </View>
      {onDelete && (
        <TouchableOpacity onPress={onDelete}>
          <Text style={styles.delete}>Obriši</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  main: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textPrimary },
  meta: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  warning: { fontFamily: fonts.semibold, fontSize: 11, color: colors.danger, marginTop: 2 },
  delete: { fontFamily: fonts.medium, color: colors.danger, fontSize: 12, marginLeft: 10 },
});
