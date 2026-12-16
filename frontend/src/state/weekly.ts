// Meta da semana e sequência de semanas cumpridas. A semana vai de segunda 00:00
// a domingo 23:59, no horário do aparelho. A meta fica guardada neste navegador.
import type { WorkoutRun } from "@gymeasy/shared";

export interface WeeklyProgress {
  readonly done: number;
  readonly goal: number;
  readonly streak: number;
}

/** Segunda-feira 00:00 (horário local) da semana de `date`. */
export function weekStart(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

function shiftWeeks(start: Date, weeks: number): Date {
  const shifted = new Date(start);
  shifted.setDate(shifted.getDate() + weeks * 7);
  return shifted;
}

export function weeklyProgress(
  runs: readonly WorkoutRun[],
  goal: number,
  now: Date,
): WeeklyProgress {
  const times = runs.map((item) => new Date(item.startedAt).getTime());
  const countIn = (start: Date) => {
    const from = start.getTime();
    const to = shiftWeeks(start, 1).getTime();
    return times.filter((time) => time >= from && time < to).length;
  };

  const current = weekStart(now);
  const done = countIn(current);
  let streak = 0;
  // Semanas completas, da passada para trás, enquanto a meta foi cumprida.
  for (let start = shiftWeeks(current, -1); countIn(start) >= goal; start = shiftWeeks(start, -1)) {
    streak++;
  }
  if (done >= goal) streak++;
  return { done, goal, streak };
}

const goalKey = (userId: string | null) => `gymeasy.weeklyGoal.${userId ?? "local"}`;

export function loadWeeklyGoal(userId: string | null, workoutsCount: number): number {
  const fallback = Math.min(6, Math.max(2, workoutsCount));
  try {
    const raw = window.localStorage.getItem(goalKey(userId));
    const value = raw === null ? Number.NaN : Number(raw);
    return Number.isInteger(value) && value >= 1 && value <= 7 ? value : fallback;
  } catch {
    return fallback;
  }
}

export function saveWeeklyGoal(userId: string | null, goal: number): void {
  try {
    window.localStorage.setItem(goalKey(userId), String(goal));
  } catch {
    // Armazenamento indisponível: vale o padrão na próxima abertura.
  }
}
