import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { saveProfile } from '@/db/queries';
import { ProfileForm } from '@/components/ProfileForm';

export default function Onboarding() {
  const db = useSQLiteContext();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Dobrodošao!</Text>
        <Text style={styles.subtitle}>
          Popuni osnovne podatke da izračunamo tvoje dnevne ciljeve kalorija i proteina.
        </Text>
        <ProfileForm
          submitLabel="Spremi i započni"
          onSubmit={async (values) => {
            await saveProfile(db, values);
            router.replace('/(tabs)');
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20 },
  title: { fontSize: 26, fontWeight: '800', color: '#1C2B23', marginBottom: 6 },
  subtitle: { fontSize: 14, color: '#4F6A5C', marginBottom: 24, lineHeight: 20 },
});
