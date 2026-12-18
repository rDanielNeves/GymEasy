// Séries por grupo muscular na semana: o ideal (o que o plano prevê) e o real (o que foi
// feito). A mesma régua para os dois: meta de 10 séries por grupo, faixa de 10 a 20.
import { MUSCLE_GROUPS, type Exercise, type Workout, type WorkoutRun } from "@gymeasy/shared";
import { weekStart } from "./weekly.js";

export const WEEKLY_TARGET_SETS = 10;
export const WEEKLY_MAX_SETS = 20;

export type Level = "none" | "low" | "below" | "ok" | "high";

export const LEVEL_LABEL: Record<Level, string> = {
  none: "sem treino",
  low: "muito pouco",
  below: "abaixo",
  ok: "na faixa",
  high: "demais",
};

export interface GroupStatus {
  readonly group: string;
  /** Inteiro; o nível e o % são calculados sobre ele. */
  readonly sets: number;
  readonly percent: number;
  readonly level: Level;
}

/** Nível numa faixa: muito pouco abaixo da metade da meta, na faixa da meta até o máximo. */
export function levelInRange(sets: number, target: number, max: number): Level {
  if (sets <= 0) return "none";
  if (sets < target / 2) return "low";
  if (sets < target) return "below";
  if (sets <= max) return "ok";
  return "high";
}

export function levelFor(sets: number): Level {
  return levelInRange(sets, WEEKLY_TARGET_SETS, WEEKLY_MAX_SETS);
}

export function percentOf(sets: number): number {
  return Math.round((sets / WEEKLY_TARGET_SETS) * 100);
}

function groupOf(exercises: readonly Exercise[], exerciseId: string): string | undefined {
  return exercises.find((exercise) => exercise.id === exerciseId)?.muscleGroup;
}

function toStatuses(totals: ReadonlyMap<string, number>): GroupStatus[] {
  return MUSCLE_GROUPS.map((group) => {
    const sets = Math.round(totals.get(group) ?? 0);
    return { group, sets, percent: percentOf(sets), level: levelFor(sets) };
  });
}

/**
 * Séries planejadas por grupo numa semana, sem arredondar. Os treinos são feitos em rodízio no
 * ritmo da meta: cada um conta meta ÷ número de treinos vezes.
 */
export function idealSetsByGroup(
  workouts: readonly Workout[],
  exercises: readonly Exercise[],
  weeklyGoal: number,
): Map<string, number> {
  const totals = new Map<string, number>();
  if (workouts.length === 0) return totals;
  const factor = weeklyGoal / workouts.length;
  for (const workout of workouts) {
    for (const item of workout.exercises) {
      const group = groupOf(exercises, item.exerciseId);
      if (group) totals.set(group, (totals.get(group) ?? 0) + item.plannedSets * factor);
    }
  }
  return totals;
}

export function idealWeek(
  workouts: readonly Workout[],
  exercises: readonly Exercise[],
  weeklyGoal: number,
): GroupStatus[] {
  return toStatuses(idealSetsByGroup(workouts, exercises, weeklyGoal));
}

/** Séries feitas (com repetições) nas sessões da semana de `now`. */
export function realWeek(
  runs: readonly WorkoutRun[],
  exercises: readonly Exercise[],
  now: Date,
): GroupStatus[] {
  const start = weekStart(now);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const totals = new Map<string, number>();
  for (const run of runs) {
    const time = new Date(run.startedAt).getTime();
    if (time < start.getTime() || time >= end.getTime()) continue;
    for (const item of run.exercises) {
      const group = groupOf(exercises, item.exerciseId);
      if (!group) continue;
      const done = item.sets.filter((set) => set.reps > 0).length;
      totals.set(group, (totals.get(group) ?? 0) + done);
    }
  }
  return toStatuses(totals);
}

/** Do grupo com menos séries para o com mais; empate na ordem dos grupos. */
export function bySets(list: readonly GroupStatus[]): GroupStatus[] {
  const order = (group: string) => MUSCLE_GROUPS.indexOf(group);
  return [...list].sort((a, b) => a.sets - b.sets || order(a.group) - order(b.group));
}

/**
 * Uma frase sobre o grupo mais fora da faixa. No Real, `planned` é o Ideal: a semana ainda está
 * em andamento, então o atraso só é citado para grupos do plano, frente ao planejado.
 */
export function summaryLine(
  list: readonly GroupStatus[],
  planned?: readonly GroupStatus[],
): string {
  const sorted = bySets(list);
  if (planned) {
    const most = sorted[sorted.length - 1];
    if (most?.level === "high") {
      return `${most.group} passou da faixa: ${String(most.sets)} séries (${String(most.percent)}%).`;
    }
    const plannedOf = (group: string) => planned.find((item) => item.group === group)?.sets ?? 0;
    const behind = sorted
      .filter((item) => plannedOf(item.group) > 0 && item.sets < plannedOf(item.group))
      .sort((a, b) => a.sets / plannedOf(a.group) - b.sets / plannedOf(b.group))[0];
    if (behind) {
      return `${behind.group}, até agora: ${String(behind.sets)} de ${String(plannedOf(behind.group))} séries planejadas.`;
    }
    return "Semana em dia com o plano. Boa!";
  }
  const most = sorted[sorted.length - 1];
  if (most?.level === "high") {
    return `${most.group} passou da faixa: ${String(most.sets)} séries (${String(most.percent)}%).`;
  }
  const least = sorted[0];
  if (least && least.sets < WEEKLY_TARGET_SETS) {
    return `${least.group} está abaixo: ${String(least.sets)} séries (${String(least.percent)}%).`;
  }
  return "Todos os grupos na faixa. Boa!";
}
