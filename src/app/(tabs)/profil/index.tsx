import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SettingsRow } from '@/components/ui/SettingsRow';
import { colors } from '@/lib/theme';

export default function PostavkeMenuScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <SettingsRow
          icon="person-outline"
          title="Osobni podaci"
          subtitle="Dob, visina, kilaža, spol, lokacija"
          onPress={() => router.push('/profil/osobni-podaci')}
        />
        <SettingsRow
          icon="flag-outline"
          title="Ciljevi"
          subtitle="Kalorije, proteini, ciljna kilaža i rok"
          onPress={() => router.push('/profil/ciljevi')}
        />
        <SettingsRow
          icon="barbell-outline"
          title="Trening"
          subtitle="Fokus, raspored, dostupna oprema"
          onPress={() => router.push('/profil/trening')}
        />
        <SettingsRow
          icon="restaurant-outline"
          title="Prehrana"
          subtitle="AI prepoznavanje, alergije, kreatin"
          onPress={() => router.push('/profil/prehrana')}
        />
        <SettingsRow
          icon="archive-outline"
          title="Izvoz podataka"
          subtitle="Rezervna kopija baze i fotografija (ZIP)"
          onPress={() => router.push('/profil/backup')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { padding: 20, gap: 28 },
});
