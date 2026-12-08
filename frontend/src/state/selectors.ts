import {
  decisionKey,
  evaluateProgression,
  type ProgressionSuggestion,
  type SessionRecord,
} from "@gymeasy/shared";
import type { AppState, Exercise, Workout, WorkoutRun } from "./types.js";

const DAY_MS = 86_400_000;

export { decisionKey };

export function findExercise(state: AppState, exerciseId: string): Exercise | undefined {
  return state.exercises.find((exercise) => exercise.id === exerciseId);
}

/** Converte as execuções de um treino em registros de sessão para as regras de progressão. */
export function toSessionRecords(
  runs: readonly WorkoutRun[],
  workoutId: string,
  exerciseId: string,
): SessionRecord[] {
  const records: SessionRecord[] = [];
  for (const run of runs) {
    if (run.workoutId !== workoutId) continue;
    for (const item of run.exercises) {
      if (item.exerciseId !== exerciseId) continue;
      records.push({
        id: `${run.id}:${exerciseId}`,
        exerciseId,
        date: new Date(run.startedAt),
        status: "finished",
        plannedSets: item.plannedSets,
        targetReps: item.targetReps,
        targetLoadKg: item.targetLoadKg,
        sets: item.sets,
      });
    }
  }
  return records;
}

/** Sugestão de carga para um exercício num treino, calculada pelas regras de @gymeasy/shared. */
export function suggestionFor(
  state: AppState,
  workoutId: string,
  exerciseId: string,
): ProgressionSuggestion | null {
  const exercise = findExercise(state, exerciseId);
  if (!exercise) return null;

  const decided = state.decidedAt[decisionKey(workoutId, exerciseId)];
  const result = evaluateProgression(
    { exerciseId, bodyPart: exercise.bodyPart, loadType: exercise.loadType },
    toSessionRecords(state.runs, workoutId, exerciseId),
    decided === undefined ? {} : { refusedAt: new Date(decided) },
  );
  return result.suggestion;
}

/** Execuções iniciadas a partir de `since` (inclusive). */
export function runsSince(runs: readonly WorkoutRun[], since: Date): WorkoutRun[] {
  return runs.filter((run) => new Date(run.startedAt).getTime() >= since.getTime());
}

export function daysBefore(now: Date, days: number): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

export interface GroupVolume {
  readonly group: string;
  /** Soma de repetições × carga (kg) das séries registradas. */
  readonly volumeKg: number;
}

/** Volume (reps × kg) por grupo muscular, do maior para o menor. */
export function volumeByGroup(state: AppState, runs: readonly WorkoutRun[]): GroupVolume[] {
  const totals = new Map<string, number>();
  for (const run of runs) {
    for (const item of run.exercises) {
      const group = findExercise(state, item.exerciseId)?.muscleGroup ?? "Outros";
      const volume = item.sets.reduce((sum, set) => sum + set.reps * set.loadKg, 0);
      totals.set(group, (totals.get(group) ?? 0) + volume);
    }
  }
  return [...totals.entries()]
    .map(([group, volumeKg]) => ({ group, volumeKg }))
    .sort((a, b) => b.volumeKg - a.volumeKg);
}

export interface NextWorkout {
  readonly workout: Workout;
  /** Última vez que o treino foi feito; null se nunca foi feito. */
  readonly lastRunAt: Date | null;
}

/**
 * Próximo treino sugerido: um treino nunca feito tem prioridade; depois, o que
 * foi feito há mais tempo. Regra simples do MVP.
 */
export function nextSuggestedWorkout(state: AppState): NextWorkout | null {
  let best: NextWorkout | null = null;
  for (const workout of state.workouts) {
    const lastStarted = state.runs
      .filter((run) => run.workoutId === workout.id)
      .map((run) => new Date(run.startedAt).getTime())
      .reduce<number | null>(
        (latest, time) => (latest === null || time > latest ? time : latest),
        null,
      );
    const candidate: NextWorkout = {
      workout,
      lastRunAt: lastStarted === null ? null : new Date(lastStarted),
    };
    if (best === null) {
      best = candidate;
      continue;
    }
    const bestTime = best.lastRunAt?.getTime() ?? Number.NEGATIVE_INFINITY;
    const candidateTime = candidate.lastRunAt?.getTime() ?? Number.NEGATIVE_INFINITY;
    if (candidateTime < bestTime) best = candidate;
  }
  return best;
}

export interface HistoryFilter {
  /** Texto buscado no nome dos exercícios; vazio para não filtrar. */
  readonly query: string;
  /** Quantos dias para trás considerar; null para todo o período. */
  readonly days: number | null;
}

export function filterRuns(state: AppState, filter: HistoryFilter, now: Date): WorkoutRun[] {
  const term = filter.query.trim().toLocaleLowerCase("pt-BR");
  const since = filter.days === null ? null : daysBefore(now, filter.days);
  return state.runs.filter((run) => {
    if (since && new Date(run.startedAt).getTime() < since.getTime()) return false;
    if (term === "") return true;
    return run.exercises.some((item) => {
      const name = findExercise(state, item.exerciseId)?.name ?? item.exerciseId;
      return name.toLocaleLowerCase("pt-BR").includes(term);
    });
  });
}
