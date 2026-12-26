import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { EXERCISE_DEMO_IMAGES } from '@/lib/exerciseDemo';
import { colors } from '@/lib/theme';

const FRAME_INTERVAL_MS = 700;

/** `exerciseName` se koristi i kao `key` od strane roditelja da se komponenta remounta pri promjeni vježbe. */
export function ExerciseDemo({ exerciseName }: { exerciseName: string }) {
  const frames = EXERCISE_DEMO_IMAGES[exerciseName];
  const [frameIndex, setFrameIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setFrameIndex((i) => (i === 0 ? 1 : 0));
    }, FRAME_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  if (!frames) return null;

  return (
    <View style={styles.container}>
      <Image source={frames[frameIndex]} style={styles.image} resizeMode="contain" />
      <Text style={styles.hint}>Pravilna tehnika — faza pokreta se izmjenjuje</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.primaryTint,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  image: { width: '100%', height: 220, borderRadius: 8, backgroundColor: colors.card },
  hint: { fontSize: 12, color: colors.textMuted, marginTop: 8 },
});
