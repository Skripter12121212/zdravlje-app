import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getProfile, saveProfile } from '@/db/queries';
import { calculateTargets, GOAL_LABEL, LOCATION_LABEL, SEX_LABEL } from '@/lib/calc';
import { formatDateHr } from '@/lib/date';
import { ProfileForm } from '@/components/ProfileForm';
import type { Profile } from '@/lib/types';

export default function ProfilScreen() {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    setProfile(await getProfile(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (!profile) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Row label="Dob" value={`${profile.age} god.`} />
          <Row label="Visina" value={`${profile.height_cm} cm`} />
          <Row label="Kilaža" value={`${profile.weight_kg} kg`} />
          <Row label="Spol" value={SEX_LABEL[profile.sex]} />
          <Row label="Cilj" value={GOAL_LABEL[profile.goal]} />
          <Row label="Trenira" value={LOCATION_LABEL[profile.location]} />
          <Row label="Dana tjedno" value={String(profile.days_per_week)} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Dnevni ciljevi</Text>
          <Row label="Kalorije" value={`${profile.calorie_target} kcal`} />
          <Row label="Proteini" value={`${profile.protein_target_g} g`} />
        </View>

        {profile.target_weight_kg && profile.target_date && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Cilj s rokom</Text>
            <Row label="Ciljna kilaža" value={`${profile.target_weight_kg} kg`} />
            <Row label="Ciljni datum" value={formatDateHr(profile.target_date)} />
            {(() => {
              const calc = calculateTargets({
                age: profile.age,
                height_cm: profile.height_cm,
                weight_kg: profile.weight_kg,
                sex: profile.sex,
                goal: profile.goal,
                days_per_week: profile.days_per_week,
                target_weight_kg: profile.target_weight_kg,
                target_date: profile.target_date,
              });
              return (
                <>
                  {calc.weekly_rate_kg !== null && (
                    <Row label="Tempo" value={`${calc.weekly_rate_kg > 0 ? '+' : ''}${calc.weekly_rate_kg} kg/tjedno`} />
                  )}
                  {calc.unsafe_deadline && (
                    <Text style={styles.warningText}>
                      Rok je prebrz za sigurnu stopu — kalorije su prilagođene na sigurniji tempo
                      {calc.realistic_date ? `, realniji datum: ${formatDateHr(calc.realistic_date)}.` : '.'}
                    </Text>
                  )}
                </>
              );
            })()}
          </View>
        )}

        <TouchableOpacity style={styles.editBtn} onPress={() => setEditing(true)}>
          <Text style={styles.editBtnText}>Uredi profil</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={editing} animationType="slide" onRequestClose={() => setEditing(false)}>
        <SafeAreaView style={styles.safe}>
          <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.modalTitle}>Uredi profil</Text>
            <ProfileForm
              initial={profile}
              submitLabel="Spremi promjene"
              onSubmit={async (values) => {
                await saveProfile(db, values);
                setEditing(false);
                load();
              }}
            />
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditing(false)}>
              <Text style={styles.cancelBtnText}>Odustani</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8F6' },
  container: { padding: 20, gap: 16 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 4 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#1C2B23', marginBottom: 6 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F0',
  },
  rowLabel: { color: '#4F6A5C' },
  rowValue: { color: '#1C2B23', fontWeight: '700' },
  warningText: { color: '#A15C1E', fontSize: 12, marginTop: 8, lineHeight: 17 },
  editBtn: { backgroundColor: '#2E7D5B', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  editBtnText: { color: '#fff', fontWeight: '700' },
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#1C2B23', marginBottom: 10 },
  cancelBtn: { paddingVertical: 12, alignItems: 'center' },
  cancelBtnText: { color: '#7A8B82', fontWeight: '600' },
});
