// Retrospectiva do mês: treinos feitos frente à meta e séries por grupo frente ao plano.
// Calculada a qualquer momento a partir das sessões; nada é guardado no servidor.
// Limitação aceita: o ideal usa o plano e a meta de hoje.
import { MUSCLE_GROUPS, type Exercise, type Workout, type WorkoutRun } from "@gymeasy/shared";
import { idealSetsByGroup } from "./bodymap.js";

export interface GroupReview {
  readonly group: string;
  readonly real: number;
  /** Arredondado; o % usa o valor exato. */
  readonly ideal: number;
  /** null quando o plano não tem esse grupo. */
  readonly percent: number | null;
}

export interface MonthReview {
  /** "2026-11" */
  readonly key: string;
  /** "novembro de 2026" */
  readonly label: string;
  readonly sessions: number;
  readonly expectedSessions: number;
  readonly groups: GroupReview[];
  /** Até 2 grupos mais acima do plano. */
  readonly top: string[];
  /** Até 2 grupos mais abaixo do plano. */
  readonly bottom: string[];
  readonly tip: string;
}

function monthKey(year: number, month: number): string {
  return `${String(year)}-${String(month + 1).padStart(2, "0")}`;
}

function inMonth(run: WorkoutRun, year: number, month: number): boolean {
  const date = new Date(run.startedAt);
  return date.getFullYear() === year && date.getMonth() === month;
}

function tipFor(
  review: Omit<MonthReview, "tip">,
  workouts: readonly Workout[],
  exercises: readonly Exercise[],
  weeklyGoal: number,
): string {
  const { sessions, expectedSessions } = review;
  if (sessions < 0.7 * expectedSessions) {
    return `Você fez ${String(sessions)} de ${String(expectedSessions)} treinos esperados. Tente manter ${String(weeklyGoal)} por semana: a frequência pesa mais que qualquer ajuste.`;
  }
  const rated = review.groups.filter(
    (item): item is GroupReview & { percent: number } => item.percent !== null,
  );
  if (rated.length === 0) {
    return `Mês com ${String(sessions)} treinos. Monte um plano para comparar cada grupo com o ideal.`;
  }
  const ascending = [...rated].sort((a, b) => a.percent - b.percent);
  const lowest = ascending[0];
  if (lowest && lowest.percent < 70) {
    const exercise = workouts
      .flatMap((workout) => workout.exercises)
      .map((item) => exercises.find((candidate) => candidate.id === item.exerciseId))
      .find((candidate) => candidate?.muscleGroup === lowest.group);
    const skip = exercise ? ` e não pule o ${exercise.name}` : "";
    return `${lowest.group} ficou em ${String(lowest.percent)}% do plano. Priorize no próximo mês${skip}.`;
  }
  const highest = ascending[ascending.length - 1];
  if (highest && highest.percent > 130) {
    return `${highest.group} passou do plano (${String(highest.percent)}%). Alivie um pouco para recuperar melhor.`;
  }
  return `Mês equilibrado! Destaque para ${highest?.group ?? ""} (${String(highest?.percent ?? 0)}% do plano).`;
}

export function reviewMonth(
  runs: readonly WorkoutRun[],
  workouts: readonly Workout[],
  exercises: readonly Exercise[],
  weeklyGoal: number,
  year: number,
  month: number,
): MonthReview {
  const monthRuns = runs.filter((run) => inMonth(run, year, month));
  // No mês do primeiro treino, os dias contam a partir dele: quem começou no dia 24 não é
  // cobrado pelo mês inteiro.
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const first = Math.min(...runs.map((run) => new Date(run.startedAt).getTime()));
  const firstDate = new Date(first);
  const days =
    Number.isFinite(first) && firstDate.getFullYear() === year && firstDate.getMonth() === month
      ? daysInMonth - firstDate.getDate() + 1
      : daysInMonth;

  const real = new Map<string, number>();
  for (const run of monthRuns) {
    for (const item of run.exercises) {
      const group = exercises.find((exercise) => exercise.id === item.exerciseId)?.muscleGroup;
      if (!group) continue;
      const done = item.sets.filter((set) => set.reps > 0).length;
      real.set(group, (real.get(group) ?? 0) + done);
    }
  }
  const weeklyIdeal = idealSetsByGroup(workouts, exercises, weeklyGoal);

  const groups: GroupReview[] = MUSCLE_GROUPS.map((group) => {
    const ideal = ((weeklyIdeal.get(group) ?? 0) * days) / 7;
    const done = real.get(group) ?? 0;
    return {
      group,
      real: done,
      ideal: Math.round(ideal),
      percent: ideal > 0 ? Math.round((done / ideal) * 100) : null,
    };
  });
  const rated = groups.filter((item) => item.percent !== null);
  const descending = [...rated].sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0));
  // "Mais treinados" só a partir de 100% do plano; "menos treinados" são os demais.
  const top = descending.filter((item) => (item.percent ?? 0) >= 100).slice(0, 2);
  const bottom = [...descending]
    .reverse()
    .filter((item) => !top.includes(item))
    .slice(0, 2);

  const base = {
    key: monthKey(year, month),
    label: new Date(year, month, 1).toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric",
    }),
    sessions: monthRuns.length,
    expectedSessions: Math.round((weeklyGoal * days) / 7),
    groups,
    top: top.map((item) => item.group),
    bottom: bottom.map((item) => item.group),
  };
  return { ...base, tip: tipFor(base, workouts, exercises, weeklyGoal) };
}

/** Meses anteriores ao de `now` com pelo menos uma sessão, do mais recente para o mais antigo. */
export function pastReviews(
  runs: readonly WorkoutRun[],
  workouts: readonly Workout[],
  exercises: readonly Exercise[],
  weeklyGoal: number,
  now: Date,
): MonthReview[] {
  const current = now.getFullYear() * 12 + now.getMonth();
  const months = new Set<number>();
  for (const run of runs) {
    const date = new Date(run.startedAt);
    const index = date.getFullYear() * 12 + date.getMonth();
    if (index < current) months.add(index);
  }
  return [...months]
    .sort((a, b) => b - a)
    .map((index) =>
      reviewMonth(runs, workouts, exercises, weeklyGoal, Math.floor(index / 12), index % 12),
    );
}

/** A retrospectiva do mês anterior, mostrada na Início do dia 1 ao 7, se não foi dispensada. */
export function reviewForHome(
  runs: readonly WorkoutRun[],
  workouts: readonly Workout[],
  exercises: readonly Exercise[],
  weeklyGoal: number,
  now: Date,
  dismissedKey: string | null,
): MonthReview | null {
  if (now.getDate() > 7) return null;
  const previous = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const year = previous.getFullYear();
  const month = previous.getMonth();
  if (monthKey(year, month) === dismissedKey) return null;
  if (!runs.some((run) => inMonth(run, year, month))) return null;
  return reviewMonth(runs, workouts, exercises, weeklyGoal, year, month);
}

const dismissedKeyFor = (userId: string | null) => `gymeasy.retroDismissed.${userId ?? "local"}`;

export function loadRetroDismissed(userId: string | null): string | null {
  try {
    return window.localStorage.getItem(dismissedKeyFor(userId));
  } catch {
    return null;
  }
}

export function dismissRetro(userId: string | null, key: string): void {
  try {
    window.localStorage.setItem(dismissedKeyFor(userId), key);
  } catch {
    // Armazenamento indisponível: o cartão volta na próxima abertura.
  }
}
