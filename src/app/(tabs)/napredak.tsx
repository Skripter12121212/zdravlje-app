import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addCheckIn, getCheckIns } from '@/db/queries';
import { todayStr, formatDateHr } from '@/lib/date';
import { pickAndStorePhoto } from '@/lib/photos';
import { LineChart } from '@/components/LineChart';
import type { CheckIn } from '@/lib/types';

type PhotoSlot = 'front' | 'side' | 'back';
const SLOT_LABEL: Record<PhotoSlot, string> = { front: 'Sprijeda', side: 'Sa strane', back: 'Straga' };

export default function Napredak() {
  const db = useSQLiteContext();
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [weight, setWeight] = useState('');
  const [waist, setWaist] = useState('');
  const [photos, setPhotos] = useState<Record<PhotoSlot, string | null>>({
    front: null,
    side: null,
    back: null,
  });

  const load = useCallback(async () => {
    setCheckIns(await getCheckIns(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function handlePickPhoto(slot: PhotoSlot) {
    const uri = await pickAndStorePhoto('camera', slot);
    if (uri) setPhotos((p) => ({ ...p, [slot]: uri }));
  }

  async function handleSave() {
    const weightNum = parseFloat(weight);
    if (!Number.isFinite(weightNum)) {
      Alert.alert('Unesi kilažu');
      return;
    }
    await addCheckIn(db, {
      date: todayStr(),
      weight_kg: weightNum,
      waist_cm: waist.trim() ? parseFloat(waist) : null,
      photo_front: photos.front,
      photo_side: photos.side,
      photo_back: photos.back,
    });
    setWeight('');
    setWaist('');
    setPhotos({ front: null, side: null, back: null });
    setModalOpen(false);
    load();
  }

  const chartPoints = checkIns.map((c) => ({ label: formatDateHr(c.date).slice(0, 5), value: c.weight_kg }));
  const latest = checkIns[checkIns.length - 1];
  const previous = checkIns[checkIns.length - 2];

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <TouchableOpacity style={styles.newBtn} onPress={() => setModalOpen(true)}>
          <Text style={styles.newBtnText}>+ Novi tjedni check-in</Text>
        </TouchableOpacity>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Trend kilaže</Text>
          <LineChart points={chartPoints} />
        </View>

        {latest && previous && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Usporedba (sprijeda)</Text>
            <View style={styles.compareRow}>
              <View style={styles.compareCol}>
                <Text style={styles.compareLabel}>{formatDateHr(previous.date)}</Text>
                {previous.photo_front ? (
                  <Image source={{ uri: previous.photo_front }} style={styles.comparePhoto} />
                ) : (
                  <View style={[styles.comparePhoto, styles.noPhoto]} />
                )}
              </View>
              <View style={styles.compareCol}>
                <Text style={styles.compareLabel}>{formatDateHr(latest.date)}</Text>
                {latest.photo_front ? (
                  <Image source={{ uri: latest.photo_front }} style={styles.comparePhoto} />
                ) : (
                  <View style={[styles.comparePhoto, styles.noPhoto]} />
                )}
              </View>
            </View>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Povijest</Text>
          {checkIns.length === 0 && <Text style={styles.empty}>Još nema unesenih check-inova.</Text>}
          {[...checkIns].reverse().map((c) => (
            <View key={c.id} style={styles.historyRow}>
              <Text style={styles.historyDate}>{formatDateHr(c.date)}</Text>
              <Text style={styles.historyMeta}>
                {c.weight_kg} kg{c.waist_cm ? ` · struk ${c.waist_cm} cm` : ''}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <SafeAreaView style={styles.safe}>
          <ScrollView contentContainerStyle={styles.modalContent}>
            <Text style={styles.modalTitle}>Novi check-in</Text>

            <TextInput
              style={styles.input}
              placeholder="Kilaža (kg)"
              keyboardType="decimal-pad"
              value={weight}
              onChangeText={setWeight}
            />
            <TextInput
              style={styles.input}
              placeholder="Opseg struka (cm) — opcionalno"
              keyboardType="decimal-pad"
              value={waist}
              onChangeText={setWaist}
            />

            {(['front', 'side', 'back'] as PhotoSlot[]).map((slot) => (
              <TouchableOpacity key={slot} style={styles.photoRow} onPress={() => handlePickPhoto(slot)}>
                {photos[slot] ? (
                  <Image source={{ uri: photos[slot]! }} style={styles.photoThumb} />
                ) : (
                  <View style={[styles.photoThumb, styles.noPhoto]} />
                )}
                <Text style={styles.photoLabel}>Fotografija: {SLOT_LABEL[slot]}</Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveBtnText}>Spremi check-in</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalOpen(false)}>
              <Text style={styles.cancelBtnText}>Odustani</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8F6' },
  container: { padding: 20, gap: 16 },
  newBtn: { backgroundColor: '#2E7D5B', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  newBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 10 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#1C2B23' },
  empty: { color: '#7A8B82' },
  compareRow: { flexDirection: 'row', gap: 12 },
  compareCol: { flex: 1, alignItems: 'center', gap: 6 },
  compareLabel: { fontSize: 12, color: '#7A8B82' },
  comparePhoto: { width: '100%', height: 180, borderRadius: 10 },
  noPhoto: { backgroundColor: '#EEF2F0' },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F0',
  },
  historyDate: { color: '#1C2B23', fontWeight: '600' },
  historyMeta: { color: '#4F6A5C' },
  modalContent: { padding: 20, gap: 12 },
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#1C2B23', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#D7E0DB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  photoThumb: { width: 56, height: 56, borderRadius: 10 },
  photoLabel: { fontSize: 15, color: '#1C2B23', fontWeight: '600' },
  saveBtn: { backgroundColor: '#2E7D5B', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  saveBtnText: { color: '#fff', fontWeight: '700' },
  cancelBtn: { paddingVertical: 12, alignItems: 'center' },
  cancelBtnText: { color: '#7A8B82', fontWeight: '600' },
});
