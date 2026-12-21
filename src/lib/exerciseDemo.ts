import type { ImageSourcePropType } from 'react-native';

/**
 * Lokalne demonstracijske slike (javna domena, "Unlicense" — free-exercise-db projekt) za svaku
 * seed vježbu: dvije faze pokreta koje se u UI-u izmjenjuju kao jednostavna animacija. Nema
 * pristupa internetu, pa radi offline. Korisničke (custom) vježbe nemaju unos ovdje.
 */
export const EXERCISE_DEMO_IMAGES: Record<string, [ImageSourcePropType, ImageSourcePropType]> = {
  'Potisak s klupe': [
    require('../../assets/exercise-demo/Barbell_Bench_Press_-_Medium_Grip/0.jpg'),
    require('../../assets/exercise-demo/Barbell_Bench_Press_-_Medium_Grip/1.jpg'),
  ],
  Čučanj: [
    require('../../assets/exercise-demo/Barbell_Squat/0.jpg'),
    require('../../assets/exercise-demo/Barbell_Squat/1.jpg'),
  ],
  'Mrtvo dizanje': [
    require('../../assets/exercise-demo/Barbell_Deadlift/0.jpg'),
    require('../../assets/exercise-demo/Barbell_Deadlift/1.jpg'),
  ],
  'Veslanje s utegom': [
    require('../../assets/exercise-demo/One-Arm_Dumbbell_Row/0.jpg'),
    require('../../assets/exercise-demo/One-Arm_Dumbbell_Row/1.jpg'),
  ],
  'Potisak iznad glave': [
    require('../../assets/exercise-demo/Seated_Dumbbell_Press/0.jpg'),
    require('../../assets/exercise-demo/Seated_Dumbbell_Press/1.jpg'),
  ],
  Zgibovi: [
    require('../../assets/exercise-demo/Pullups/0.jpg'),
    require('../../assets/exercise-demo/Pullups/1.jpg'),
  ],
  'Biceps pregib': [
    require('../../assets/exercise-demo/Barbell_Curl/0.jpg'),
    require('../../assets/exercise-demo/Barbell_Curl/1.jpg'),
  ],
  'Triceps ekstenzija': [
    require('../../assets/exercise-demo/Standing_Dumbbell_Triceps_Extension/0.jpg'),
    require('../../assets/exercise-demo/Standing_Dumbbell_Triceps_Extension/1.jpg'),
  ],
  'Potisak nogama': [
    require('../../assets/exercise-demo/Leg_Press/0.jpg'),
    require('../../assets/exercise-demo/Leg_Press/1.jpg'),
  ],
  'Pregib nogu': [
    require('../../assets/exercise-demo/Lying_Leg_Curls/0.jpg'),
    require('../../assets/exercise-demo/Lying_Leg_Curls/1.jpg'),
  ],
  'Hip thrust': [
    require('../../assets/exercise-demo/Barbell_Hip_Thrust/0.jpg'),
    require('../../assets/exercise-demo/Barbell_Hip_Thrust/1.jpg'),
  ],
  'Bugarski čučanj': [
    require('../../assets/exercise-demo/Split_Squat_with_Dumbbells/0.jpg'),
    require('../../assets/exercise-demo/Split_Squat_with_Dumbbells/1.jpg'),
  ],
  'Zakoračaj s utegom': [
    require('../../assets/exercise-demo/Dumbbell_Lunges/0.jpg'),
    require('../../assets/exercise-demo/Dumbbell_Lunges/1.jpg'),
  ],
  Sklekovi: [
    require('../../assets/exercise-demo/Pushups/0.jpg'),
    require('../../assets/exercise-demo/Pushups/1.jpg'),
  ],
  'Čučanj s tijelom': [
    require('../../assets/exercise-demo/Bodyweight_Squat/0.jpg'),
    require('../../assets/exercise-demo/Bodyweight_Squat/1.jpg'),
  ],
  Trbušnjaci: [
    require('../../assets/exercise-demo/Sit-Up/0.jpg'),
    require('../../assets/exercise-demo/Sit-Up/1.jpg'),
  ],
  Plank: [
    require('../../assets/exercise-demo/Plank/0.jpg'),
    require('../../assets/exercise-demo/Plank/1.jpg'),
  ],
  'Ruski twist': [
    require('../../assets/exercise-demo/Russian_Twist/0.jpg'),
    require('../../assets/exercise-demo/Russian_Twist/1.jpg'),
  ],
  'Bočna daska': [
    require('../../assets/exercise-demo/Side_Bridge/0.jpg'),
    require('../../assets/exercise-demo/Side_Bridge/1.jpg'),
  ],
  'Guma veslanje': [
    require('../../assets/exercise-demo/One-Arm_Dumbbell_Row/0.jpg'),
    require('../../assets/exercise-demo/One-Arm_Dumbbell_Row/1.jpg'),
  ],
  'Guma biceps pregib': [
    require('../../assets/exercise-demo/Barbell_Curl/0.jpg'),
    require('../../assets/exercise-demo/Barbell_Curl/1.jpg'),
  ],
  'Francuski potisak na klupi': [
    require('../../assets/exercise-demo/Lying_Triceps_Press/0.jpg'),
    require('../../assets/exercise-demo/Lying_Triceps_Press/1.jpg'),
  ],
  'Preskakanje vijače': [
    require('../../assets/exercise-demo/Rope_Jumping/0.jpg'),
    require('../../assets/exercise-demo/Rope_Jumping/1.jpg'),
  ],
};

export function hasExerciseDemo(exerciseName: string): boolean {
  return exerciseName in EXERCISE_DEMO_IMAGES;
}
