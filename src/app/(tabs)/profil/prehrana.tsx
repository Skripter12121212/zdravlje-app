import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getSetting, setSetting } from '@/db/queries';
import { formatDateHr, todayStr } from '@/lib/date';
import { cancelCreatineReminders } from '@/lib/notifications';
import { Card } from '@/components/ui/Card';
import { CardHeader } from '@/components/ui/CardHeader';
import { colors } from '@/lib/theme';

export default function PrehranaPostavkeScreen() {
  const db = useSQLiteContext();
  const [apiKey, setApiKey] = useState('');
  const [dislikes, setDislikes] = useState('');
  const [aiSaved, setAiSaved] = useState(false);
  const [creatineEnabled, setCreatineEnabled] = useState(false);
  const [creatineStartDate, setCreatineStartDate] = useState<string | null>(null);

  const load = useCallback(async () => {
    setApiKey((await getSetting(db, 'gemini_api_key')) ?? '');
    setDislikes((await getSetting(db, 'dislikes')) ?? '');
    setCreatineEnabled((await getSetting(db, 'creatine_enabled')) === '1');
    setCreatineStartDate(await getSetting(db, 'creatine_start_date'));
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

  async function handleToggleCreatineEnabled() {
    if (creatineEnabled) {
      await setSetting(db, 'creatine_enabled', '0');
      const idsRaw = await getSetting(db, `creatine_reminder_ids_${todayStr()}`);
      if (idsRaw) await cancelCreatineReminders(JSON.parse(idsRaw));
      setCreatineEnabled(false);
    } else {
      await setSetting(db, 'creatine_enabled', '1');
      if (!creatineStartDate) {
        const start = todayStr();
        await setSetting(db, 'creatine_start_date', start);
        setCreatineStartDate(start);
      }
      setCreatineEnabled(true);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Card>
          <CardHeader icon="sparkles-outline" title="AI i preference" />
          <Text style={styles.fieldLabel}>Gemini API ključ</Text>
          <TextInput
            importantForAutofill="no"
            style={styles.input}
            value={apiKey}
            onChangeText={setApiKey}
            placeholder="Zalijepi svoj Gemini API ključ"
            placeholderTextColor={colors.textSecondary}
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
            placeholderTextColor={colors.textSecondary}
            multiline
          />
          <TouchableOpacity style={styles.saveBtn} onPress={saveAiSettings}>
            <Text style={styles.saveBtnText}>{aiSaved ? 'Spremljeno ✓' : 'Spremi AI postavke'}</Text>
          </TouchableOpacity>
        </Card>

        <Card>
          <CardHeader icon="flask-outline" title="Postavke kreatina" />
          <Text style={styles.helperText}>
            Kreatin je opcionalan. Kad ga uključiš, na Početnoj dobivaš preporučenu dozu, praćenje
            od kada ga koristiš, satne podsjetnike za uzimanje (od 12h) i malo povećan cilj vode.
          </Text>
          {creatineEnabled && creatineStartDate && (
            <Text style={[styles.fieldLabel, { marginTop: 10 }]}>
              Koristiš ga od {formatDateHr(creatineStartDate)}.
            </Text>
          )}
          <TouchableOpacity
            style={[styles.saveBtn, creatineEnabled && styles.disableBtn, { marginTop: 10 }]}
            onPress={handleToggleCreatineEnabled}
          >
            <Text style={[styles.saveBtnText, creatineEnabled && styles.disableBtnText]}>
              {creatineEnabled ? 'Prestani pratiti kreatin' : 'Uključi praćenje kreatina'}
            </Text>
          </TouchableOpacity>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { padding: 20, gap: 16 },
  fieldLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  helperText: { color: colors.textSecondary, fontSize: 11, marginTop: 6, lineHeight: 15 },
  input: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
  },
  multiline: { minHeight: 60, textAlignVertical: 'top' },
  saveBtn: {
    backgroundColor: colors.primaryTint,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  saveBtnText: { color: colors.primary, fontWeight: '700' },
  disableBtn: { backgroundColor: colors.warningTint },
  disableBtnText: { color: colors.danger },
});
