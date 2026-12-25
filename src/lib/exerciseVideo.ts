import { Linking } from 'react-native';

/** Engleski nazivi poznatih vježbi radi preciznijeg pretraživanja videa s pravilnom tehnikom. */
const EXERCISE_NAME_EN: Record<string, string> = {
  'Potisak s klupe': 'dumbbell bench press',
  Čučanj: 'barbell squat',
  'Mrtvo dizanje': 'deadlift',
  'Veslanje s utegom': 'dumbbell row',
  'Potisak iznad glave': 'overhead press',
  Zgibovi: 'pull up',
  'Biceps pregib': 'bicep curl',
  'Triceps ekstenzija': 'tricep extension',
  'Potisak nogama': 'leg press',
  'Pregib nogu': 'leg curl',
  'Hip thrust': 'hip thrust',
  'Bugarski čučanj': 'bulgarian split squat',
  'Zakoračaj s utegom': 'dumbbell lunge',
  Sklekovi: 'push up',
  'Čučanj s tijelom': 'bodyweight squat',
  Trbušnjaci: 'crunches',
  Plank: 'plank',
  'Ruski twist': 'russian twist',
  'Bočna daska': 'side plank',
  'Guma veslanje': 'resistance band row',
  'Guma biceps pregib': 'resistance band bicep curl',
  'Francuski potisak na klupi': 'skull crusher',
  'Preskakanje vijače': 'jump rope',
  'Sjedeći uspon na prste': 'seated calf raise',
};

/** Otvara YouTube pretragu za video pravilne tehnike izvođenja vježbe. */
export function openFormVideo(exerciseName: string): void {
  const query = EXERCISE_NAME_EN[exerciseName] ?? `${exerciseName} exercise`;
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${query} correct form tutorial`)}`;
  Linking.openURL(url).catch(() => {});
}
