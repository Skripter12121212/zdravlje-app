import { Stack } from 'expo-router';

export default function ProfilStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#F4F8F6' },
        headerTitleStyle: { color: '#1C2B23', fontWeight: '700' },
        headerTintColor: '#2E7D5B',
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Postavke' }} />
      <Stack.Screen name="osobni-podaci" options={{ title: 'Osobni podaci' }} />
      <Stack.Screen name="ciljevi" options={{ title: 'Ciljevi' }} />
      <Stack.Screen name="trening" options={{ title: 'Trening' }} />
      <Stack.Screen name="prehrana" options={{ title: 'Prehrana' }} />
    </Stack>
  );
}
