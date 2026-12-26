import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getLatestCheckIn, getProfile, getSetting } from '@/db/queries';
import { calculateBodyFatPercent, calculateTargets } from '@/lib/calc';
import { formatDateHr } from '@/lib/date';
import { Card } from '@/components/ui/Card';
import { CardHeader } from '@/components/ui/CardHeader';
import { colors } from '@/lib/theme';
import type { CheckIn, Profile } from '@/lib/types';

const DEFAULT_TRAINING_MINUTES = [45, 45, 45, 45, 45, 45, 45];

function latestBodyFatPercent(profile: Profile, latestCheckIn: CheckIn | null): number | null {
  if (!latestCheckIn) return null;
  return calculateBodyFatPercent({
    sex: profile.sex,
    height_cm: profile.height_cm,
    neck_cm: latestCheckIn.neck_cm,
    waist_cm: latestCheckIn.waist_cm,
    hips_cm: latestCheckIn.hips_cm,
  });
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default function CiljeviScreen() {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [metabolismAdjustment, setMetabolismAdjustment] = useState(0);
  const [latestCheckIn, setLatestCheckIn] = useState<CheckIn | null>(null);
  const [trainingMinutes, setTrainingMinutes] = useState<number[]>(DEFAULT_TRAINING_MINUTES);

  const load = useCallback(async () => {
    setProfile(await getProfile(db));
    const adjustmentRaw = await getSetting(db, 'metabolism_adjustment_kcal');
    setMetabolismAdjustment(adjustmentRaw ? Number(adjustmentRaw) : 0);
    setLatestCheckIn(await getLatestCheckIn(db));
    const minutesRaw = await getSetting(db, 'training_minutes_per_weekday');
    setTrainingMinutes(minutesRaw ? JSON.parse(minutesRaw) : DEFAULT_TRAINING_MINUTES);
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
          <CardHeader icon="flag-outline" title="Dnevni ciljevi" />
          <Row label="Kalorije" value={`${profile.calorie_target} kcal`} />
          <Row label="Proteini" value={`${profile.protein_target_g} g`} />
          {metabolismAdjustment !== 0 && (
            <Text style={styles.helperText}>
              Uključena je korekcija od {metabolismAdjustment > 0 ? '+' : ''}
              {metabolismAdjustment} kcal/dan na temelju tvog stvarnog praćenja (kilaža + obroci) —
              formula je prilagođena tvom pravom metabolizmu.
            </Text>
          )}
        </Card>

        {profile.target_weight_kg && profile.target_date && (
          <Card>
            <CardHeader icon="calendar-outline" title="Cilj s rokom" />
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
                daily_activity_level: profile.daily_activity_level,
                weekly_strength_minutes: trainingMinutes.reduce((sum, m) => sum + m, 0),
                target_weight_kg: profile.target_weight_kg,
                target_date: profile.target_date,
                body_fat_percent: latestBodyFatPercent(profile, latestCheckIn),
              });
              return (
                <>
                  {calc.weekly_rate_kg !== null && calc.weekly_rate_kg !== 0 ? (
                    <Row label="Tempo" value={`${calc.weekly_rate_kg > 0 ? '+' : ''}${calc.weekly_rate_kg} kg/tjedno`} />
                  ) : (
                    <Row label="Tempo" value="Ciljna kilaža dosegnuta — održavanje" />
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
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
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
  warningText: { color: colors.warningText, fontSize: 12, marginTop: 8, lineHeight: 17 },
  helperText: { color: colors.textSecondary, fontSize: 11, marginTop: 6, lineHeight: 15 },
});
