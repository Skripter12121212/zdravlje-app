import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { getProfile } from '@/db/queries';
import { colors } from '@/lib/theme';

export default function Index() {
  const db = useSQLiteContext();
  const [target, setTarget] = useState<'/onboarding' | '/(tabs)' | null>(null);

  useEffect(() => {
    let active = true;
    getProfile(db).then((profile) => {
      if (active) setTarget(profile ? '/(tabs)' : '/onboarding');
    });
    return () => {
      active = false;
    };
  }, [db]);

  if (!target) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return <Redirect href={target} />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
});
