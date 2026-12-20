import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getProfile, getSetting, saveProfile, setSetting } from '@/db/queries';
import { calculateTargets, GOAL_LABEL, LOCATION_LABEL, SEX_LABEL } from '@/lib/calc';
import { formatDateHr } from '@/lib/date';
import { ProfileForm } from '@/components/ProfileForm';
import type { Profile } from '@/lib/types';

export default function ProfilScreen() {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [dislikes, setDislikes] = useState('');
  const [aiSaved, setAiSaved] = useState(false);

  const load = useCallback(async () => {
    setProfile(await getProfile(db));
    setApiKey((await getSetting(db, 'gemini_api_key')) ?? '');
    setDislikes((await getSetting(db, 'dislikes')) ?? '');
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const saveAiSettings = async () => {
    await setSetting(db, 'gemini_api_key', apiKey.trim());
    await setSetting(db, 'dislikes', dislikes.trim());
    setAiSaved(true);
    setTimeout(() => setAiSaved(false), 2000);
  };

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

        <View style={styles.card}>
          <Text style={styles.cardTitle}>AI i preference</Text>
          <Text style={styles.fieldLabel}>Gemini API ključ</Text>
          <TextInput
            importantForAutofill="no"
            style={styles.input}
            value={apiKey}
            onChangeText={setApiKey}
            placeholder="Zalijepi svoj Gemini API ključ"
            placeholderTextColor="#A6B5AC"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.helperText}>
            Besplatan ključ dobiješ na aistudio.google.com. Koristi se za prepoznavanje obroka sa
            slike. Ključ ostaje samo u aplikaciji na tvom telefonu.
          </Text>
          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Alergije / namirnice koje ne jedeš</Text>
          <TextInput
            importantForAutofill="no"
            style={[styles.input, styles.multiline]}
            value={dislikes}
            onChangeText={setDislikes}
            placeholder="Npr. laktoza, kikiriki, gljive..."
            placeholderTextColor="#A6B5AC"
            multiline
          />
          <TouchableOpacity style={styles.saveAiBtn} onPress={saveAiSettings}>
            <Text style={styles.saveAiBtnText}>{aiSaved ? 'Spremljeno ✓' : 'Spremi AI postavke'}</Text>
          </TouchableOpacity>
        </View>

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
  fieldLabel: { color: '#4F6A5C', fontSize: 13, fontWeight: '600', marginBottom: 6 },
  input: {
    backgroundColor: '#F4F8F6',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#1C2B23',
  },
  multiline: { minHeight: 60, textAlignVertical: 'top' },
  helperText: { color: '#7A8B82', fontSize: 11, marginTop: 6, lineHeight: 15 },
  saveAiBtn: {
    backgroundColor: '#E8F2EC',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  saveAiBtnText: { color: '#2E7D5B', fontWeight: '700' },
  editBtn: { backgroundColor: '#2E7D5B', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  editBtnText: { color: '#fff', fontWeight: '700' },
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#1C2B23', marginBottom: 10 },
  cancelBtn: { paddingVertical: 12, alignItems: 'center' },
  cancelBtnText: { color: '#7A8B82', fontWeight: '600' },
});
