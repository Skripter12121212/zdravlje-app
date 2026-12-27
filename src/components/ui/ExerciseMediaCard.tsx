import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, fonts } from '@/lib/theme';
import { CategoryPhoto } from '@/components/CategoryPhoto';

/**
 * Redak vježbe s većom foto-karticom — dijeli se između Početne (prikaz dana) i Treninga (lista
 * rasporeda). Fotografija dolazi iz istog `CategoryPhoto`/`category_photos` sustava kao i dosad.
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
  photoSize = 68,
}: {
  name: string;
  meta: string;
  photoUri?: string;
  photoCategoryId?: string;
  onPressPhoto: () => void;
  onPress?: () => void;
  actionLabel?: string;
  onPressAction?: () => void;
  photoSize?: number;
}) {
  const Wrapper = onPress ? TouchableOpacity : View;

  return (
    <Wrapper style={styles.row} {...(onPress ? { onPress, activeOpacity: 0.7 } : {})}>
      <CategoryPhoto
        uri={photoUri}
        categoryId={photoCategoryId}
        kind="vjezba"
        icon="barbell"
        label={name}
        size={photoSize}
        onPress={onPressPhoto}
      />
      <View style={styles.main}>
        <Text style={styles.title}>{name}</Text>
        <Text style={styles.meta}>{meta}</Text>
      </View>
      {actionLabel && onPressAction && (
        <TouchableOpacity onPress={onPressAction}>
          <Text style={styles.action}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </Wrapper>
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
  action: { fontFamily: fonts.semibold, color: colors.primary, fontSize: 12, marginLeft: 10 },
});
