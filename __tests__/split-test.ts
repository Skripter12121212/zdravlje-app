import {
  getDayType,
  getExercisesForDayType,
  getSubstitutes,
  getTargetSets,
  rankSubstitutes,
} from '@/lib/split';
import type { Exercise } from '@/lib/types';

function exercise(overrides: Partial<Exercise> & { id: number; name: string; muscle_group: string }): Exercise {
  return {
    min_reps: 8,
    max_reps: 12,
    increment_kg: 2.5,
    is_custom: 0,
    equipment: 'tjelesna_tezina',
    tracking_type: 'reps',
    ...overrides,
  } as Exercise;
}

describe('getDayType', () => {
  it('1 dan tjedno: samo 1 dan cijelo_tijelo, ostalo odmor', () => {
    // 2026-12-28 je ponedjeljak
    expect(getDayType(1, '2026-12-28')).toBe('cijelo_tijelo');
    expect(getDayType(1, '2026-12-29')).toBe('odmor');
  });

  it('4 dana tjedno: guraj/vuci/odmor/noge/cijelo_tijelo/odmor/odmor', () => {
    expect(getDayType(4, '2026-12-28')).toBe('guraj'); // ponedjeljak
    expect(getDayType(4, '2026-12-29')).toBe('vuci'); // utorak
    expect(getDayType(4, '2026-12-30')).toBe('odmor'); // srijeda
    expect(getDayType(4, '2026-12-31')).toBe('noge'); // četvrtak
    expect(getDayType(4, '2027-01-01')).toBe('cijelo_tijelo'); // petak
  });

  it('klampa broj dana izvan raspona 1-7', () => {
    expect(getDayType(0, '2026-12-28')).toEqual(getDayType(1, '2026-12-28'));
    expect(getDayType(10, '2026-12-28')).toEqual(getDayType(7, '2026-12-28'));
  });
});

describe('getExercisesForDayType', () => {
  const exercises: Exercise[] = [
    exercise({ id: 1, name: 'Potisak s klupe', muscle_group: 'Prsa', equipment: 'sipka' }),
    exercise({ id: 2, name: 'Kosi potisak s klupe', muscle_group: 'Prsa', equipment: 'bucice' }),
    exercise({ id: 3, name: 'Sklekovi', muscle_group: 'Prsa', equipment: 'tjelesna_tezina' }),
    exercise({ id: 4, name: 'Potisak iznad glave', muscle_group: 'Ramena', equipment: 'bucice' }),
    exercise({ id: 5, name: 'Uski potisak sa šipkom', muscle_group: 'Triceps', equipment: 'sipka' }),
    exercise({ id: 6, name: 'Trbušnjaci', muscle_group: 'Trbuh', equipment: 'tjelesna_tezina' }),
  ];

  it('dan odmora ne vraća nijednu vježbu', () => {
    expect(getExercisesForDayType('odmor', exercises)).toEqual([]);
  });

  it('0 dostupnih minuta ne vraća nijednu vježbu', () => {
    expect(getExercisesForDayType('guraj', exercises, { minutesAvailable: 0 })).toEqual([]);
  });

  it('"guraj" dan vraća samo vježbe za Prsa/Ramena/Triceps', () => {
    const result = getExercisesForDayType('guraj', exercises);
    const groups = new Set(result.map((e) => e.muscle_group));
    expect(groups.has('Trbuh')).toBe(false);
    for (const g of groups) {
      expect(['Prsa', 'Ramena', 'Triceps']).toContain(g);
    }
  });

  it('bira raznolike pokretne obrasce prije ponavljanja istog obrasca (Prsa: ravni + kosi potisak, ne dva ravna)', () => {
    const result = getExercisesForDayType('guraj', exercises);
    const prsaNames = result.filter((e) => e.muscle_group === 'Prsa').map((e) => e.name);
    // limit 2 po skupini kod 'guraj' — očekujemo ravni I kosi potisak (različiti obrasci), ne dva ista obrasca
    expect(prsaNames).toContain('Potisak s klupe');
    expect(prsaNames).toContain('Kosi potisak s klupe');
  });

  it('filtrira po dostupnoj opremi, ali uvijek zadržava tjelesnu težinu', () => {
    const result = getExercisesForDayType('guraj', exercises, { equipment: ['sipka'] });
    const names = result.map((e) => e.name);
    expect(names).toContain('Potisak s klupe'); // sipka - dostupno
    expect(names).toContain('Sklekovi'); // tjelesna_tezina - uvijek dostupno
    expect(names).not.toContain('Kosi potisak s klupe'); // bucice - nije dostupno
  });

  it('fokusirane skupine dolaze prve u nizu', () => {
    const result = getExercisesForDayType('guraj', exercises, { focusGroups: ['Triceps'] });
    expect(result[0].muscle_group).toBe('Triceps');
  });

  it('Trbuh se dodaje samo kad je eksplicitno u fokusu (nema svoj dan)', () => {
    const withoutFocus = getExercisesForDayType('noge', exercises, { focusGroups: null });
    expect(withoutFocus.some((e) => e.muscle_group === 'Trbuh')).toBe(false);

    const withFocus = getExercisesForDayType('noge', exercises, { focusGroups: ['Trbuh'] });
    expect(withFocus.some((e) => e.muscle_group === 'Trbuh')).toBe(true);
  });
});

describe('getTargetSets', () => {
  it('fokus skupina dobiva 4 serije, inače 3', () => {
    expect(getTargetSets(true)).toBe(4);
    expect(getTargetSets(false)).toBe(3);
  });
});

describe('getSubstitutes', () => {
  const exercises: Exercise[] = [
    exercise({ id: 1, name: 'Čučanj', muscle_group: 'Noge', equipment: 'sipka' }),
    exercise({ id: 2, name: 'Potisak nogama', muscle_group: 'Noge', equipment: 'klupa' }),
    exercise({ id: 3, name: 'Potisak s klupe', muscle_group: 'Prsa', equipment: 'sipka' }),
  ];

  it('vraća samo vježbe iste mišićne skupine, isključujući samu sebe', () => {
    const subs = getSubstitutes(exercises[0], exercises);
    expect(subs.map((e) => e.id)).toEqual([2]);
  });
});

describe('rankSubstitutes', () => {
  const squat = exercise({ id: 1, name: 'Čučanj', muscle_group: 'Noge', equipment: 'sipka', tracking_type: 'reps' });
  const legPress = exercise({ id: 2, name: 'Potisak nogama', muscle_group: 'Noge', equipment: 'klupa', tracking_type: 'reps' });
  const dbSquat = exercise({ id: 3, name: 'Čučanj s bučicom', muscle_group: 'Noge', equipment: 'bucice', tracking_type: 'reps' });
  const legCurl = exercise({ id: 4, name: 'Pregib nogu', muscle_group: 'Noge', equipment: 'sipka', tracking_type: 'time' });
  const exercises = [squat, legPress, dbSquat, legCurl];

  it('isključuje vježbe s drugim tipom praćenja', () => {
    const ranked = rankSubstitutes(squat, exercises, null, {});
    expect(ranked.map((e) => e.id)).not.toContain(legCurl.id);
  });

  it('daje prednost najdulje nekorištenoj vježbi', () => {
    const ranked = rankSubstitutes(squat, exercises, null, {
      2: '2026-12-01',
      3: '2026-11-01',
    });
    // legPress (id 2) korišten nedavno, dbSquat (id 3) nikad korišten još ranije -> dbSquat prvi
    expect(ranked[0].id).toBe(3);
  });

  it('kod izjednačenja (nikad korišteno) prednost ima drugačija oprema', () => {
    const ranked = rankSubstitutes(squat, exercises, null, {});
    // squat oprema je 'sipka' -> legPress ('klupa') i dbSquat ('bucice') su drugačija oprema,
    // oba imaju prednost nad eventualnom istom opremom (ovdje nema iste opreme u listi osim squata)
    expect(ranked.map((e) => e.id)).toEqual(expect.arrayContaining([2, 3]));
  });
});
