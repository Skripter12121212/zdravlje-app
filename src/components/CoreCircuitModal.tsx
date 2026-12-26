import { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { buildCoreCircuitSequence, type CoreCircuitTier } from '@/lib/coreCircuit';
import { ExerciseDemo } from '@/components/ExerciseDemo';
import { colors } from '@/lib/theme';

const PREVIEW_SECONDS = 10;
const RATING_LABELS: Record<number, string> = {
  1: 'Vrlo lagano',
  2: 'Lagano',
  3: 'Taman',
  4: 'Teško',
  5: 'Vrlo teško',
};

interface Props {
  visible: boolean;
  tierDef: CoreCircuitTier;
  onFinish: (rating: number) => void;
  onCancel: () => void;
}

/**
 * Tajmer za trbušni krug: 10s pregled prve vježbe → rad → odmor (tijekom kojeg se prikazuje
 * SLJEDEĆA vježba) → rad → ... → na kraju ocjena 1-5 koja određuje razinu za sljedeći put
 * (vidi nextCoreCircuitTier u coreCircuit.ts).
 */
export function CoreCircuitModal({ visible, tierDef, onFinish, onCancel }: Props) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <SafeAreaView style={styles.safe}>
        {visible && <CoreCircuitRunner tierDef={tierDef} onFinish={onFinish} onCancel={onCancel} />}
      </SafeAreaView>
    </Modal>
  );
}

function CoreCircuitRunner({ tierDef, onFinish, onCancel }: Omit<Props, 'visible'>) {
  const [sequence] = useState(() => buildCoreCircuitSequence(tierDef));
  const [stepIndex, setStepIndex] = useState(0);
  const [phase, setPhase] = useState<'preview' | 'work' | 'rest' | 'rating'>('preview');
  const [secondsLeft, setSecondsLeft] = useState(PREVIEW_SECONDS);

  function advancePhase() {
    if (phase === 'preview') {
      setPhase('work');
      setSecondsLeft(sequence[stepIndex].exercise.workSeconds);
      return;
    }
    if (phase === 'work') {
      if (stepIndex === sequence.length - 1) {
        setPhase('rating');
        return;
      }
      setPhase('rest');
      setSecondsLeft(tierDef.restSeconds);
      return;
    }
    const nextIndex = stepIndex + 1;
    setStepIndex(nextIndex);
    setPhase('work');
    setSecondsLeft(sequence[nextIndex].exercise.workSeconds);
  }

  useEffect(() => {
    if (phase === 'rating') return undefined;
    const t = setTimeout(
      () => {
        if (secondsLeft <= 0) {
          advancePhase();
        } else {
          setSecondsLeft((s) => s - 1);
        }
      },
      secondsLeft <= 0 ? 0 : 1000
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, secondsLeft, stepIndex]);

  if (phase === 'rating') {
    return (
      <View style={styles.center}>
        <Text style={styles.ratingTitle}>Gotovo! Koliko je bilo teško?</Text>
        <View style={styles.ratingRow}>
          {[1, 2, 3, 4, 5].map((n) => (
            <TouchableOpacity key={n} style={styles.ratingBtn} onPress={() => onFinish(n)}>
              <Text style={styles.ratingNumber}>{n}</Text>
              <Text style={styles.ratingLabel}>{RATING_LABELS[n]}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  }

  const current = sequence[stepIndex];
  const next = sequence[stepIndex + 1];
  const shown = phase === 'rest' ? next?.exercise : current.exercise;
  const phaseLabel = phase === 'preview' ? 'Pripremi se' : phase === 'work' ? 'Radi' : 'Odmor — sljedeće:';

  return (
    <View style={styles.flex}>
      <TouchableOpacity style={styles.cancelRow} onPress={onCancel}>
        <Text style={styles.cancelText}>✕ Prekini</Text>
      </TouchableOpacity>

      <View style={styles.center}>
        <Text style={styles.roundText}>
          Runda {current.round}/{tierDef.rounds}
        </Text>
        <Text style={styles.phaseLabel}>{phaseLabel}</Text>
        <Text style={styles.exerciseName}>{shown?.name}</Text>
        <Text style={styles.seconds}>{secondsLeft}</Text>
        {shown && <ExerciseDemo key={shown.name} exerciseName={shown.name} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  cancelRow: { padding: 20 },
  cancelText: { color: colors.textSecondary, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  roundText: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  phaseLabel: { color: colors.textSecondary, fontSize: 15, fontWeight: '700', marginTop: 4 },
  exerciseName: { color: colors.textPrimary, fontSize: 24, fontWeight: '800', textAlign: 'center', marginTop: 6 },
  seconds: { color: colors.primary, fontSize: 64, fontWeight: '800', marginVertical: 12 },
  ratingTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: '800', textAlign: 'center', marginBottom: 20 },
  ratingRow: { gap: 10, width: '100%' },
  ratingBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  ratingNumber: { color: colors.dark, fontWeight: '800', fontSize: 18 },
  ratingLabel: { color: colors.dark, fontWeight: '600', fontSize: 14 },
});
