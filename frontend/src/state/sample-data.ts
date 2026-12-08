import { EXERCISE_LIBRARY } from "@gymeasy/shared";
import type { AppState, MeasurementEntry, Workout, WorkoutRun } from "./types.js";

// Dados de exemplo em memória, usados nos testes das telas.
// As datas são relativas a "agora", para que o resumo da semana tenha conteúdo.

const DAY_MS = 86_400_000;

const SAMPLE_WORKOUTS: readonly Workout[] = [
  {
    id: "treino-a",
    name: "Treino A",
    muscleGroup: "Peito",
    exercises: [
      { exerciseId: "supino", plannedSets: 3, targetReps: 10, targetLoadKg: 40 },
      { exerciseId: "crucifixo", plannedSets: 3, targetReps: 12, targetLoadKg: 10 },
    ],
  },
  {
    id: "treino-b",
    name: "Treino B",
    muscleGroup: "Pernas",
    exercises: [{ exerciseId: "agachamento", plannedSets: 3, targetReps: 8, targetLoadKg: 60 }],
  },
];

function isoDaysAgo(now: Date, days: number): string {
  return new Date(now.getTime() - days * DAY_MS).toISOString();
}

function sampleRunA(id: string, startedAt: string): WorkoutRun {
  return {
    id,
    workoutId: "treino-a",
    workoutName: "Treino A",
    startedAt,
    exercises: [
      {
        exerciseId: "supino",
        plannedSets: 3,
        targetReps: 10,
        targetLoadKg: 40,
        sets: [
          { setNumber: 1, reps: 10, loadKg: 40 },
          { setNumber: 2, reps: 10, loadKg: 40 },
          { setNumber: 3, reps: 10, loadKg: 40 },
        ],
      },
      {
        exerciseId: "crucifixo",
        plannedSets: 3,
        targetReps: 12,
        targetLoadKg: 10,
        sets: [
          { setNumber: 1, reps: 12, loadKg: 10 },
          { setNumber: 2, reps: 12, loadKg: 10 },
          { setNumber: 3, reps: 11, loadKg: 10 },
        ],
      },
    ],
  };
}

function sampleMeasurements(now: Date): MeasurementEntry[] {
  const dateOf = (days: number) => isoDaysAgo(now, days).slice(0, 10);
  return [
    { id: "m-1", type: "body_weight", date: dateOf(40), value: 82.4 },
    { id: "m-2", type: "body_weight", date: dateOf(12), value: 81.9 },
    { id: "m-3", type: "body_weight", date: dateOf(1), value: 81.5 },
    { id: "m-4", type: "waist", date: dateOf(40), value: 88 },
    { id: "m-5", type: "waist", date: dateOf(1), value: 87.2 },
  ];
}

/** Estado de exemplo; `now` define as datas relativas das sessões e medidas. */
export function createSampleState(now: Date): AppState {
  return {
    exercises: EXERCISE_LIBRARY,
    workouts: SAMPLE_WORKOUTS,
    runs: [sampleRunA("run-1", isoDaysAgo(now, 6)), sampleRunA("run-2", isoDaysAgo(now, 2))],
    measurements: sampleMeasurements(now),
    decidedAt: {},
  };
}
