import { router } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { saveProfile, setSetting } from '@/db/queries';
import { ProfileForm } from '@/components/ProfileForm';
import { ensureNotificationsReady } from '@/lib/notifications';
import { connectHealthConnectSteps, isHealthConnectAvailable } from '@/lib/stepsConnect';
import { connectHealthConnectSleep } from '@/lib/sleepConnect';
import { colors, fonts } from '@/lib/theme';

/**
 * Traži sve "skrivene" dozvole (obavijesti, Health Connect koraci i spavanje) odmah nakon
 * onboardinga, dok je korisnik tek krenuo koristiti app — inače bi ostale skrivene iza postavki
 * koje mnogi nikad ne posjete (podsjetnici za kreatin, Profil > Trening), pa se dozvole nikad ne bi
 * ni zatražile. Neuspjeh bilo koje (odbijena dozvola, Health Connect nedostupan na uređaju) ne
 * prekida onboarding.
 */
async function requestInitialPermissions(db: SQLiteDatabase): Promise<void> {
  try {
    await ensureNotificationsReady();
  } catch {
    // Obavijesti nisu kritične za rad aplikacije - nastavi bez obzira na ishod.
  }
  try {
    if (await isHealthConnectAvailable()) {
      const stepsGranted = await connectHealthConnectSteps();
      if (stepsGranted) await setSetting(db, 'health_connect_enabled', '1');
      const sleepGranted = await connectHealthConnectSleep();
      if (sleepGranted) await setSetting(db, 'health_connect_sleep_enabled', '1');
    }
  } catch {
    // Health Connect nije dostupan na ovom uređaju ili je dozvola odbijena - nastavi bez obzira.
  }
}

export default function Onboarding() {
  const db = useSQLiteContext();

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior="height">
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.title}>Dobrodošao!</Text>
          <Text style={styles.subtitle}>
            Popuni osnovne podatke da izračunamo tvoje dnevne ciljeve kalorija i proteina.
          </Text>
          <ProfileForm
            submitLabel="Spremi i započni"
            onSubmit={async (values) => {
              await saveProfile(db, values);
              await requestInitialPermissions(db);
              router.replace('/(tabs)');
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  container: { padding: 20 },
  title: { fontSize: 26, fontFamily: fonts.extrabold, color: colors.textPrimary, marginBottom: 6 },
  subtitle: { fontSize: 14, color: colors.textSecondary, marginBottom: 24, lineHeight: 20 },
});
