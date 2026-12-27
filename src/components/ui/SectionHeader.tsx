import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, fonts } from '@/lib/theme';

export function SectionHeader({
  title,
  actionLabel,
  onPressAction,
}: {
  title: string;
  actionLabel?: string;
  onPressAction?: () => void;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{title}</Text>
      {actionLabel && onPressAction && (
        <TouchableOpacity onPress={onPressAction}>
          <Text style={styles.action}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 18,
    color: colors.textPrimary,
  },
  action: { fontFamily: fonts.semibold, fontSize: 13, color: colors.primary },
});
