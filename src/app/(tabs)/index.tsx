import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addWater, getDailyTotals, getProfile, getWaterForDate } from '@/db/queries';
import { waterGoalMl } from '@/lib/calc';
import { todayStr, formatDateHr } from '@/lib/date';
import { ProgressBar } from '@/components/ProgressBar';
import type { Profile } from '@/lib/types';

const WATER_STEP = 250;

export default function Home() {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [water, setWater] = useState(0);
  const [totals, setTotals] = useState({ calories: 0, protein_g: 0 });

  const date = todayStr();

  const load = useCallback(async () => {
    const [p, w, t] = await Promise.all([
      getProfile(db),
      getWaterForDate(db, date),
      getDailyTotals(db, date),
    ]);
    setProfile(p);
    setWater(w);
    setTotals(t);
  }, [db, date]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function handleAddWater() {
    await addWater(db, date, WATER_STEP);
    setWater((w) => w + WATER_STEP);
  }

  if (!profile) return null;

  const waterGoal = waterGoalMl(profile.weight_kg);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.date}>{formatDateHr(date)}</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Kalorije</Text>
          <Text style={styles.cardValue}>
            {Math.round(totals.calories)} / {profile.calorie_target} kcal
          </Text>
          <ProgressBar progress={totals.calories / profile.calorie_target} color="#2E7D5B" />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Proteini</Text>
          <Text style={styles.cardValue}>
            {Math.round(totals.protein_g)} / {profile.protein_target_g} g
          </Text>
          <ProgressBar progress={totals.protein_g / profile.protein_target_g} color="#3B6FB6" />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Voda</Text>
          <Text style={styles.cardValue}>
            {water} / {waterGoal} ml
          </Text>
          <ProgressBar progress={water / waterGoal} color="#2CA6D6" />
          <TouchableOpacity style={styles.waterBtn} onPress={handleAddWater}>
            <Text style={styles.waterBtnText}>+ {WATER_STEP} ml</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoText}>
            Trening danas? Otvori karticu &quot;Trening&quot; za unos serija i prijedlog kilaže.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8F6' },
  container: { padding: 20, gap: 16 },
  date: { fontSize: 15, color: '#4F6A5C', marginBottom: 4, fontWeight: '600' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },
  cardTitle: { fontSize: 14, color: '#4F6A5C', fontWeight: '600' },
  cardValue: { fontSize: 20, fontWeight: '800', color: '#1C2B23' },
  waterBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#E5F3FA',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    marginTop: 4,
  },
  waterBtnText: { color: '#1C6E94', fontWeight: '700' },
  infoCard: {
    backgroundColor: '#EAF4EF',
    borderRadius: 14,
    padding: 16,
  },
  infoText: { color: '#1C2B23', fontSize: 13, lineHeight: 19 },
});
