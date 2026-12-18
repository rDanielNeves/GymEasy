// Séries por músculo na semana, para o boneco anatômico: o principal de um exercício conta
// 1 série e o secundário ½. A faixa depende do tamanho do músculo.
import {
  muscleRange,
  MUSCLES,
  musclesOf,
  type MuscleId,
  type Workout,
  type WorkoutRun,
} from "@gymeasy/shared";
import { levelInRange, type Level } from "./bodymap.js";
import { weekStart } from "./weekly.js";

export interface MuscleStatus {
  readonly muscle: MuscleId;
  /** Inteiro; o nível e o % são calculados sobre ele. */
  readonly sets: number;
  /** % da meta do músculo. */
  readonly percent: number;
  readonly level: Level;
  readonly target: number;
  readonly max: number;
}

function addSets(totals: Map<MuscleId, number>, exerciseId: string, sets: number): void {
  const map = musclesOf(exerciseId);
  if (!map) return;
  for (const id of map.primary) totals.set(id, (totals.get(id) ?? 0) + sets);
  for (const id of map.secondary) totals.set(id, (totals.get(id) ?? 0) + sets / 2);
}

function toStatuses(totals: ReadonlyMap<MuscleId, number>): MuscleStatus[] {
  return MUSCLES.map(({ id }) => {
    const sets = Math.round(totals.get(id) ?? 0);
    const { target, max } = muscleRange(id);
    return {
      muscle: id,
      sets,
      percent: Math.round((sets / target) * 100),
      level: levelInRange(sets, target, max),
      target,
      max,
    };
  });
}

/** O que o plano prevê numa semana: cada treino conta meta ÷ número de treinos vezes. */
export function idealMuscles(workouts: readonly Workout[], weeklyGoal: number): MuscleStatus[] {
  const totals = new Map<MuscleId, number>();
  const factor = workouts.length === 0 ? 0 : weeklyGoal / workouts.length;
  for (const workout of workouts) {
    for (const item of workout.exercises)
      addSets(totals, item.exerciseId, item.plannedSets * factor);
  }
  return toStatuses(totals);
}

/** Séries feitas (com repetições) nas sessões da semana de `now`, de segunda a domingo. */
export function realMuscles(runs: readonly WorkoutRun[], now: Date): MuscleStatus[] {
  const start = weekStart(now);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const totals = new Map<MuscleId, number>();
  for (const run of runs) {
    const time = new Date(run.startedAt).getTime();
    if (time < start.getTime() || time >= end.getTime()) continue;
    for (const item of run.exercises) {
      addSets(totals, item.exerciseId, item.sets.filter((set) => set.reps > 0).length);
    }
  }
  return toStatuses(totals);
}
