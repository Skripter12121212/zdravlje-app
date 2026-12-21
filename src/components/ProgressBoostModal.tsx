import { Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatDateHr } from '@/lib/date';
import type { CheckIn } from '@/lib/types';

interface Props {
  visible: boolean;
  firstCheckIn: CheckIn;
  latestCheckIn: CheckIn;
  quote: string;
  onClose: () => void;
}

/**
 * Prikazuje se kad je prepoznato "popuštanje" (vidi lib/motivation.ts) — podsjeća korisnika,
 * usporedbom prve i zadnje fotografije, koliko je već napravio/la, umjesto da samo ispisuje
 * brojke. Nema AI poziva — radi odmah i offline.
 */
export function ProgressBoostModal({ visible, firstCheckIn, latestCheckIn, quote, onClose }: Props) {
  const weightDelta = Math.round((latestCheckIn.weight_kg - firstCheckIn.weight_kg) * 10) / 10;
  const isSameCheckIn = firstCheckIn.id === latestCheckIn.id;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <SafeAreaView style={styles.safe}>
          <Text style={styles.title}>Pogledaj koliko si prešao/la</Text>

          <View style={styles.photoRow}>
            <View style={styles.photoCol}>
              <Text style={styles.photoLabel}>{formatDateHr(firstCheckIn.date)}</Text>
              {firstCheckIn.photo_front ? (
                <Image source={{ uri: firstCheckIn.photo_front }} style={styles.photo} />
              ) : (
                <View style={[styles.photo, styles.noPhoto]} />
              )}
            </View>
            {!isSameCheckIn && (
              <View style={styles.photoCol}>
                <Text style={styles.photoLabel}>{formatDateHr(latestCheckIn.date)}</Text>
                {latestCheckIn.photo_front ? (
                  <Image source={{ uri: latestCheckIn.photo_front }} style={styles.photo} />
                ) : (
                  <View style={[styles.photo, styles.noPhoto]} />
                )}
              </View>
            )}
          </View>

          {!isSameCheckIn && (
            <Text style={styles.weightText}>
              {weightDelta < 0 ? `${weightDelta} kg` : weightDelta > 0 ? `+${weightDelta} kg` : 'Ista kilaža'} od
              početka
            </Text>
          )}

          <Text style={styles.quote}>{quote}</Text>

          <TouchableOpacity style={styles.btn} onPress={onClose}>
            <Text style={styles.btnText}>Nastavljam dalje</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(28,43,35,0.96)' },
  safe: { flex: 1, padding: 24, justifyContent: 'center', gap: 20 },
  title: { color: '#fff', fontSize: 22, fontWeight: '800', textAlign: 'center' },
  photoRow: { flexDirection: 'row', gap: 12, justifyContent: 'center' },
  photoCol: { alignItems: 'center', gap: 8, flex: 1, maxWidth: 180 },
  photoLabel: { color: '#D7E6DC', fontSize: 12 },
  photo: { width: '100%', height: 220, borderRadius: 14 },
  noPhoto: { backgroundColor: '#2F4237' },
  weightText: { color: '#fff', fontSize: 16, fontWeight: '700', textAlign: 'center' },
  quote: { color: '#D7E6DC', fontSize: 15, lineHeight: 22, textAlign: 'center' },
  btn: {
    backgroundColor: '#2E7D5B',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
