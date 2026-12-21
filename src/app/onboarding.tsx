import { useRef } from 'react';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { saveProfile } from '@/db/queries';
import { useKeyboardAwareScroll } from '@/lib/scrollToInput';
import { ProfileForm } from '@/components/ProfileForm';

export default function Onboarding() {
  const db = useSQLiteContext();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const { onFocus, onScroll, onLayout } = useKeyboardAwareScroll(scrollRef);

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior="height">
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.container}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onLayout={onLayout}
        >
          <Text style={styles.title}>Dobrodošao!</Text>
          <Text style={styles.subtitle}>
            Popuni osnovne podatke da izračunamo tvoje dnevne ciljeve kalorija i proteina.
          </Text>
          <ProfileForm
            submitLabel="Spremi i započni"
            onFieldFocus={onFocus}
            onSubmit={async (values) => {
              await saveProfile(db, values);
              router.replace('/(tabs)');
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  flex: { flex: 1 },
  container: { padding: 20 },
  title: { fontSize: 26, fontWeight: '800', color: '#1C2B23', marginBottom: 6 },
  subtitle: { fontSize: 14, color: '#4F6A5C', marginBottom: 24, lineHeight: 20 },
});
