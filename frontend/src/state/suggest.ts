// Do boneco para o treino: qual músculo está mais atrás no plano, que exercício
// ajuda e em que treino ele cabe melhor.
import {
  exercisesForMuscle,
  MUSCLES,
  type Exercise,
  type MuscleId,
  type Workout,
} from "@gymeasy/shared";
import type { MuscleStatus } from "./muscles.js";

/** O mesmo padrão do editor, sem carga: a pessoa informa a dela no treino. */
const NEW_EXERCISE = { plannedSets: 3, targetReps: 10, targetLoadKg: 0 };

export interface MuscleTip {
  readonly status: MuscleStatus;
  readonly exercise: Exercise;
  readonly workout: Workout;
  readonly text: string;
}

const hasExercise = (workout: Workout, exerciseId: string) =>
  workout.exercises.some((item) => item.exerciseId === exerciseId);

const totalSets = (workout: Workout) =>
  workout.exercises.reduce((total, item) => total + item.plannedSets, 0);

/** Músculos com exercício próprio e abaixo da faixa, do mais atrasado ao menos. */
function laggingMuscles(ideal: readonly MuscleStatus[]): MuscleStatus[] {
  const withoutOwn = new Set(MUSCLES.filter((item) => item.note).map((item) => item.id));
  return ideal
    .filter((item) => item.sets < item.target && !withoutOwn.has(item.muscle))
    .sort((a, b) => a.percent - b.percent);
}

export function laggingMuscle(ideal: readonly MuscleStatus[]): MuscleStatus | undefined {
  return laggingMuscles(ideal)[0];
}

/** O primeiro exercício principal que ainda não está nos treinos; se todos estão, o primeiro. */
export function suggestedExercise(
  muscle: MuscleId,
  workouts: readonly Workout[],
): Exercise | undefined {
  const { primary } = exercisesForMuscle(muscle);
  return (
    primary.find((item) => !workouts.some((workout) => hasExercise(workout, item.id))) ?? primary[0]
  );
}

/**
 * O treino de menos séries entre os que já trabalham o grupo do exercício ou, se
 * nenhum trabalha, entre todos. Um treino que já tem o exercício fica por último.
 */
export function suggestedWorkout(
  exercise: Exercise,
  workouts: readonly Workout[],
  exercises: readonly Exercise[],
): Workout | undefined {
  const open = workouts.filter((workout) => !hasExercise(workout, exercise.id));
  const candidates = open.length > 0 ? open : workouts;
  const groupOf = new Map(exercises.map((item) => [item.id, item.muscleGroup]));
  const sameGroup = candidates.filter((workout) =>
    workout.exercises.some((item) => groupOf.get(item.exerciseId) === exercise.muscleGroup),
  );
  return [...(sameGroup.length > 0 ? sameGroup : candidates)].sort(
    (a, b) => totalSets(a) - totalSets(b),
  )[0];
}

/** A dica do músculo mais atrás no plano para o qual ainda há algo a adicionar. */
export function muscleTip(
  ideal: readonly MuscleStatus[],
  workouts: readonly Workout[],
  exercises: readonly Exercise[],
): MuscleTip | undefined {
  for (const status of laggingMuscles(ideal)) {
    const exercise = suggestedExercise(status.muscle, workouts);
    const workout = exercise && suggestedWorkout(exercise, workouts, exercises);
    if (!exercise || !workout || hasExercise(workout, exercise.id)) continue;
    const name = MUSCLES.find((item) => item.id === status.muscle)?.name ?? status.muscle;
    const situation =
      status.sets === 0
        ? "não aparece no plano"
        : `está abaixo no plano: ${String(status.sets)} de ${String(status.target)} séries`;
    return {
      status,
      exercise,
      workout,
      text: `${name} ${situation}. Experimente ${exercise.name} no ${workout.name}.`,
    };
  }
  return undefined;
}

/** O treino com o exercício no fim, ou null se ele já está lá. */
export function withExercise(workout: Workout, exerciseId: string): Workout | null {
  if (hasExercise(workout, exerciseId)) return null;
  return { ...workout, exercises: [...workout.exercises, { exerciseId, ...NEW_EXERCISE }] };
}
