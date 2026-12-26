import { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HIIT_REST_SECONDS, HIIT_ROUNDS, HIIT_WORK_SECONDS, hiitTotalMinutes } from '@/lib/hiit';
import { colors } from '@/lib/theme';

interface Props {
  visible: boolean;
  onFinish: (totalMinutes: number) => void;
  onCancel: () => void;
}

/** Tajmer za Norvešku 4x4 HIIT metodu: 4 intervala visokog intenziteta / 3 min aktivni odmor. */
export function HiitTimerModal({ visible, onFinish, onCancel }: Props) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <SafeAreaView style={styles.safe}>
        {visible && <HiitRunner onFinish={onFinish} onCancel={onCancel} />}
      </SafeAreaView>
    </Modal>
  );
}

function HiitRunner({ onFinish, onCancel }: Omit<Props, 'visible'>) {
  const [round, setRound] = useState(1);
  const [phase, setPhase] = useState<'work' | 'rest'>('work');
  const [secondsLeft, setSecondsLeft] = useState(HIIT_WORK_SECONDS);

  function advancePhase() {
    if (phase === 'work') {
      if (round === HIIT_ROUNDS) {
        onFinish(hiitTotalMinutes());
        return;
      }
      setPhase('rest');
      setSecondsLeft(HIIT_REST_SECONDS);
      return;
    }
    setRound((r) => r + 1);
    setPhase('work');
    setSecondsLeft(HIIT_WORK_SECONDS);
  }

  useEffect(() => {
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
  }, [phase, secondsLeft, round]);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;

  return (
    <View style={styles.flex}>
      <TouchableOpacity style={styles.cancelRow} onPress={onCancel}>
        <Text style={styles.cancelText}>✕ Prekini</Text>
      </TouchableOpacity>

      <View style={styles.center}>
        <Text style={styles.roundText}>
          Interval {round}/{HIIT_ROUNDS}
        </Text>
        <Text style={styles.phaseLabel}>{phase === 'work' ? 'Visoki intenzitet' : 'Aktivni odmor'}</Text>
        <Text style={styles.seconds}>
          {minutes}:{String(seconds).padStart(2, '0')}
        </Text>
        <Text style={styles.hint}>
          {phase === 'work' ? '85-95% maksimalnog pulsa' : 'Lagano kretanje, pusti puls da padne'}
        </Text>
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
  phaseLabel: { color: colors.textSecondary, fontSize: 18, fontWeight: '800', marginTop: 4 },
  seconds: { color: colors.primary, fontSize: 64, fontWeight: '800', marginVertical: 12 },
  hint: { color: colors.textMuted, fontSize: 13, textAlign: 'center' },
});
