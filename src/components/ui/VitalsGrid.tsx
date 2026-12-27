import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '@/lib/theme';

export interface VitalsCell {
  icon: ComponentProps<typeof Ionicons>['name'];
  iconColor?: string;
  label: string;
  value: string;
  valueColor?: string;
  meta?: string;
  onPressMeta?: () => void;
  progress?: number;
  progressColor?: string;
}

/**
 * Kompaktna 2x2 tablica glanceable metrika (voda/koraci/san/cardio) — umjesto četiri
 * odvojene kartice istog izgleda zaredom (WHOOP/Oura: izbjegavaj "zid identičnih kutija").
 * Detaljne akcije (unos sna, dodavanje cardija...) ostaju u zasebnim karticama ispod.
 */
export function VitalsGrid({ cells }: { cells: [VitalsCell, VitalsCell, VitalsCell, VitalsCell] }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Cell cell={cells[0]} borderRight />
        <Cell cell={cells[1]} />
      </View>
      <View style={[styles.row, styles.rowBorderTop]}>
        <Cell cell={cells[2]} borderRight />
        <Cell cell={cells[3]} />
      </View>
    </View>
  );
}

function Cell({ cell, borderRight }: { cell: VitalsCell; borderRight?: boolean }) {
  return (
    <View style={[styles.cell, borderRight && styles.cellBorderRight]}>
      <View style={styles.labelRow}>
        <Ionicons name={cell.icon} size={14} color={cell.iconColor ?? colors.primary} />
        <Text style={styles.label}>{cell.label}</Text>
      </View>
      <Text style={[styles.value, cell.valueColor ? { color: cell.valueColor } : null]}>{cell.value}</Text>
      {cell.meta && (
        <Text
          style={[styles.meta, cell.onPressMeta && styles.metaLink]}
          onPress={cell.onPressMeta}
        >
          {cell.meta}
        </Text>
      )}
      {cell.progress !== undefined && (
        <View style={styles.barTrack}>
          <View
            style={[
              styles.barFill,
              {
                width: `${Math.max(0, Math.min(1, cell.progress)) * 100}%`,
                backgroundColor: cell.progressColor ?? colors.primary,
              },
            ]}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: radius.xl + 2,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row' },
  rowBorderTop: { borderTopWidth: 1, borderTopColor: colors.border },
  cell: { flex: 1, padding: spacing.lg, gap: spacing.xs + 2 },
  cellBorderRight: { borderRightWidth: 1, borderRightColor: colors.border },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.textSecondary,
  },
  value: { fontFamily: fonts.extrabold, fontSize: 19, color: colors.textPrimary },
  meta: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  metaLink: { fontFamily: fonts.semibold, color: colors.primary },
  barTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    marginTop: 2,
  },
  barFill: { height: '100%', borderRadius: 3 },
});
