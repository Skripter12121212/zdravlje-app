import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { KeyboardAvoidingView, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getProfile, saveProfile } from '@/db/queries';
import { GOAL_LABEL, LOCATION_LABEL, SEX_LABEL } from '@/lib/calc';
import { ProfileForm } from '@/components/ProfileForm';
import { Card } from '@/components/ui/Card';
import { colors } from '@/lib/theme';
import type { Profile } from '@/lib/types';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default function OsobniPodaciScreen() {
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
        <Card>
          <Row label="Dob" value={`${profile.age} god.`} />
          <Row label="Visina" value={`${profile.height_cm} cm`} />
          <Row label="Kilaža" value={`${profile.weight_kg} kg`} />
          <Row label="Spol" value={SEX_LABEL[profile.sex]} />
          <Row label="Cilj" value={GOAL_LABEL[profile.goal]} />
          <Row label="Trenira" value={LOCATION_LABEL[profile.location]} />
          <Row label="Dana tjedno" value={String(profile.days_per_week)} />
        </Card>

        <TouchableOpacity style={styles.editBtn} onPress={() => setEditing(true)}>
          <Text style={styles.editBtnText}>Uredi profil</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={editing} animationType="slide" onRequestClose={() => setEditing(false)}>
        <SafeAreaView style={styles.safe}>
          <KeyboardAvoidingView style={styles.flex} behavior="height">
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
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  container: { padding: 20, gap: 16 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowLabel: { color: colors.textMuted },
  rowValue: { color: colors.textPrimary, fontWeight: '700' },
  editBtn: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  editBtnText: { color: '#fff', fontWeight: '700' },
  modalTitle: { fontSize: 22, fontWeight: '800', color: colors.textPrimary, marginBottom: 10 },
  cancelBtn: { paddingVertical: 12, alignItems: 'center' },
  cancelBtnText: { color: colors.textSecondary, fontWeight: '600' },
});
