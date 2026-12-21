// O que a pessoa fez da última vez e a maior carga de cada exercício, tirados do histórico.
import {
  formatLoad,
  validateLoadKg,
  validateReps,
  type SetRecord,
  type WorkoutRun,
} from "@gymeasy/shared";
import type { DraftSet } from "./session-draft.js";

export interface LastTime {
  readonly startedAt: string;
  readonly sets: readonly SetRecord[];
}

/** Séries feitas do exercício em cada sessão, de qualquer treino. */
function performances(runs: readonly WorkoutRun[], exerciseId: string): LastTime[] {
  return runs.flatMap((run) => {
    const sets = run.exercises
      .filter((item) => item.exerciseId === exerciseId)
      .flatMap((item) => item.sets)
      .filter((set) => set.reps > 0);
    return sets.length > 0 ? [{ startedAt: run.startedAt, sets }] : [];
  });
}

export function lastTime(runs: readonly WorkoutRun[], exerciseId: string): LastTime | null {
  const time = (item: LastTime) => new Date(item.startedAt).getTime();
  return performances(runs, exerciseId).reduce<LastTime | null>(
    (latest, item) => (latest === null || time(item) > time(latest) ? item : latest),
    null,
  );
}

/** "3×10 com 40 kg", "10, 10 e 9 com 40 kg" ou "10×40 kg, 8×42,5 kg". */
export function describeSets(sets: readonly SetRecord[]): string {
  const [first] = sets;
  if (!first) return "";
  if (sets.some((set) => set.loadKg !== first.loadKg)) {
    return sets.map((set) => `${String(set.reps)}×${formatLoad(set.loadKg, "kg")}`).join(", ");
  }
  const reps = sets.map((set) => String(set.reps));
  const text = sets.every((set) => set.reps === first.reps)
    ? `${String(sets.length)}×${String(first.reps)}`
    : `${reps.slice(0, -1).join(", ")} e ${reps.at(-1) ?? ""}`;
  return first.loadKg > 0 ? `${text} com ${formatLoad(first.loadKg, "kg")}` : `${text} sem carga`;
}

/** Maior carga já feita no exercício; 0 se nunca fez ou se não usa carga. */
export function bestLoad(runs: readonly WorkoutRun[], exerciseId: string): number {
  return performances(runs, exerciseId)
    .flatMap((item) => item.sets)
    .reduce((best, set) => Math.max(best, set.loadKg), 0);
}

/** Maior carga marcada nesta sessão, se passou da marca. A primeira vez não é recorde. */
export function newRecord(rows: readonly DraftSet[], best: number): number | null {
  if (best <= 0) return null;
  const loads = rows
    .filter((row) => row.done && row.load.trim() !== "")
    .filter((row) => !validateReps(Number(row.reps)) && !validateLoadKg(Number(row.load)))
    .map((row) => Number(row.load));
  const top = Math.max(0, ...loads);
  return top > best ? top : null;
}
