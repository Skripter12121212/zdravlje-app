import { Stack } from 'expo-router';
import { colors } from '@/lib/theme';

export default function ProfilStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.card },
        headerTitleStyle: { color: colors.textPrimary, fontWeight: '700' },
        headerTintColor: colors.primary,
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Postavke' }} />
      <Stack.Screen name="osobni-podaci" options={{ title: 'Osobni podaci' }} />
      <Stack.Screen name="ciljevi" options={{ title: 'Ciljevi' }} />
      <Stack.Screen name="trening" options={{ title: 'Trening' }} />
      <Stack.Screen name="prehrana" options={{ title: 'Prehrana' }} />
      <Stack.Screen name="backup" options={{ title: 'Izvoz podataka' }} />
    </Stack>
  );
}
