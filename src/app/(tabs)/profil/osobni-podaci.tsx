import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getProfile, saveProfile } from '@/db/queries';
import { SEX_LABEL } from '@/lib/calc';
import { Card } from '@/components/ui/Card';
import { CardHeader } from '@/components/ui/CardHeader';
import { colors, fonts } from '@/lib/theme';
import type { Profile, Sex } from '@/lib/types';

const SEX_OPTIONS: Sex[] = ['muski', 'zenski'];

export default function OsobniPodaciScreen() {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [sex, setSex] = useState<Sex>('muski');
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    const p = await getProfile(db);
    setProfile(p);
    if (p) {
      setAge(String(p.age));
      setHeight(String(p.height_cm));
      setWeight(String(p.weight_kg));
      setSex(p.sex);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const parsedAge = parseInt(age, 10);
  const parsedHeight = parseFloat(height);
  const parsedWeight = parseFloat(weight);
  const valid =
    Number.isFinite(parsedAge) && parsedAge > 0 && Number.isFinite(parsedHeight) && parsedHeight > 0 &&
    Number.isFinite(parsedWeight) && parsedWeight > 0;

  async function handleSave() {
    if (!profile || !valid) return;
    const updated: Profile = {
      ...profile,
      age: parsedAge,
      height_cm: parsedHeight,
      weight_kg: parsedWeight,
      sex,
    };
    await saveProfile(db, updated);
    setProfile(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  if (!profile) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior="height">
      <ScrollView contentContainerStyle={styles.container}>
        <Card>
          <CardHeader icon="person-outline" title="Osobni podaci" />

          <Text style={styles.fieldLabel}>Dob (godine)</Text>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={age}
            onChangeText={setAge}
            placeholder="npr. 30"
            placeholderTextColor={colors.textSecondary}
          />

          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Visina (cm)</Text>
          <TextInput
            style={styles.input}
            keyboardType="decimal-pad"
            value={height}
            onChangeText={setHeight}
            placeholder="npr. 180"
            placeholderTextColor={colors.textSecondary}
          />

          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Trenutna kilaža (kg)</Text>
          <TextInput
            style={styles.input}
            keyboardType="decimal-pad"
            value={weight}
            onChangeText={setWeight}
            placeholder="npr. 85"
            placeholderTextColor={colors.textSecondary}
          />

          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Spol</Text>
          <View style={styles.segmented}>
            {SEX_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt}
                style={[styles.segment, sex === opt && styles.segmentActive]}
                onPress={() => setSex(opt)}
              >
                <Text style={[styles.segmentText, sex === opt && styles.segmentTextActive]}>
                  {SEX_LABEL[opt]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, !valid && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={!valid}
          >
            <Text style={styles.saveBtnText}>{saved ? 'Spremljeno ✓' : 'Spremi'}</Text>
          </TouchableOpacity>
        </Card>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  container: { padding: 20, gap: 28 },
  fieldLabel: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold, marginBottom: 6 },
  input: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
  },
  segmented: { flexDirection: 'row', gap: 8 },
  segment: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: colors.card,
  },
  segmentActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  segmentText: { color: colors.textPrimary, fontSize: 13, fontFamily: fonts.medium },
  segmentTextActive: { color: colors.dark },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnText: { color: colors.dark, fontFamily: fonts.bold },
});
