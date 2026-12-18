// Coach de regras: lê o histórico e devolve observações curtas, calculadas no
// aparelho (sem IA, sem custo, funciona offline).
import {
  alternativesFor,
  EXERCISE_LIBRARY,
  formatLoad,
  isSessionMet,
  type SetRecord,
  type Workout,
  type WorkoutRun,
} from "@gymeasy/shared";
import { weekStart } from "./weekly.js";

export type CoachKind = "longStreak" | "fatigue" | "stagnation" | "belowTarget" | "progress";

export interface CoachNote {
  readonly id: string;
  readonly kind: CoachKind;
  readonly text: string;
}

const DAY_MS = 86_400_000;
const STAGNATION_MIN_SESSIONS = 4;
const STAGNATION_SESSIONS = 3;
const STAGNATION_ACTIVE_DAYS = 21;
const BELOW_TARGET_ACTIVE_DAYS = 14;
const LONG_STREAK_WEEKS = 7;
const PROGRESS_WINDOW_DAYS = 28;
const PROGRESS_MIN_GAIN = 0.05;

/** Desempenho de uma sessão: melhor série pelo 1RM estimado (Epley). Sem carga = 0. */
export function sessionScore(sets: readonly SetRecord[]): number {
  return sets.reduce(
    (best, set) => (set.loadKg > 0 ? Math.max(best, set.loadKg * (1 + set.reps / 30)) : best),
    0,
  );
}

interface ExerciseSession {
  readonly date: Date;
  readonly score: number;
  readonly bestLoadKg: number;
  readonly met: boolean;
  readonly targetLoadKg: number;
}

function exerciseName(exerciseId: string): string {
  return EXERCISE_LIBRARY.find((item) => item.id === exerciseId)?.name ?? exerciseId;
}

/** "A, B e C"; com mais de `max` nomes, "A, B, C e mais N". */
function listNames(names: readonly string[], max = Infinity): string {
  if (names.length > max) {
    return `${names.slice(0, max).join(", ")} e mais ${String(names.length - max)}`;
  }
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} e ${names.at(-1) ?? ""}`;
}

/** Sessões de cada exercício, de todos os treinos, em ordem de data. */
function historyByExercise(runs: readonly WorkoutRun[]): Map<string, ExerciseSession[]> {
  const history = new Map<string, ExerciseSession[]>();
  for (const run of runs) {
    const date = new Date(run.startedAt);
    for (const item of run.exercises) {
      // Exercício pulado (nenhuma série feita) não diz nada sobre força.
      if (item.sets.length === 0) continue;
      const list = history.get(item.exerciseId) ?? [];
      list.push({
        date,
        score: sessionScore(item.sets),
        bestLoadKg: item.sets.reduce((max, set) => Math.max(max, set.loadKg), 0),
        met: isSessionMet({
          id: run.id,
          exerciseId: item.exerciseId,
          date,
          status: "finished",
          plannedSets: item.plannedSets,
          targetReps: item.targetReps,
          targetLoadKg: item.targetLoadKg,
          sets: item.sets,
        }),
        targetLoadKg: item.targetLoadKg,
      });
      history.set(item.exerciseId, list);
    }
  }
  for (const list of history.values()) list.sort((a, b) => a.date.getTime() - b.date.getTime());
  return history;
}

function daysBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / DAY_MS;
}

function longStreakNote(runs: readonly WorkoutRun[], now: Date): CoachNote | null {
  const weeks = new Set(runs.map((run) => weekStart(new Date(run.startedAt)).getTime()));
  const start = weekStart(now);
  if (!weeks.has(start.getTime())) start.setDate(start.getDate() - 7);
  let count = 0;
  while (weeks.has(start.getTime())) {
    count++;
    start.setDate(start.getDate() - 7);
  }
  if (count < LONG_STREAK_WEEKS) return null;
  return {
    id: "longStreak:geral",
    kind: "longStreak",
    text: `${String(count)} semanas seguidas de treino. Considere uma semana leve, com cerca de 60% da carga.`,
  };
}

/** Quantos exercícios o aviso de cansaço cita pelo nome. */
const FATIGUE_MAX_NAMES = 3;

function belowTargetNotes(history: Map<string, ExerciseSession[]>, now: Date): CoachNote[] {
  const below: { exerciseId: string; targetLoadKg: number }[] = [];
  for (const [exerciseId, sessions] of history) {
    const last = sessions.at(-1);
    const previous = sessions.at(-2);
    if (!last || !previous || last.met || previous.met) continue;
    if (daysBetween(last.date, now) > BELOW_TARGET_ACTIVE_DAYS) continue;
    below.push({ exerciseId, targetLoadKg: last.targetLoadKg });
  }
  if (below.length >= 2) {
    const names = listNames(
      below.map((item) => exerciseName(item.exerciseId)),
      FATIGUE_MAX_NAMES,
    );
    return [
      {
        id: "fatigue:geral",
        kind: "fatigue",
        text: `Duas sessões abaixo da meta em ${names}: pode ser cansaço. Considere uma semana leve.`,
      },
    ];
  }
  return below
    .filter((item) => item.targetLoadKg > 0)
    .map((item) => {
      const reduced = Math.round(item.targetLoadKg * 0.9 * 2) / 2;
      return {
        id: `belowTarget:${item.exerciseId}`,
        kind: "belowTarget" as const,
        // Com carga pequena, 90% arredondado pode ser a própria meta.
        text:
          reduced < item.targetLoadKg
            ? `${exerciseName(item.exerciseId)}: duas sessões abaixo da meta. Reduza para ${formatLoad(reduced, "kg")} e suba de novo.`
            : `${exerciseName(item.exerciseId)}: duas sessões abaixo da meta. Reduza um pouco as repetições e suba de novo.`,
      };
    });
}

function stagnationNotes(
  history: Map<string, ExerciseSession[]>,
  workouts: readonly Workout[],
  now: Date,
): CoachNote[] {
  const found: { note: CoachNote; sessions: number }[] = [];
  for (const [exerciseId, all] of history) {
    const scored = all.filter((session) => session.score > 0);
    // Depois de uma pausa longa, recuperar a carga não é estagnação: conta só a
    // partir da volta.
    let restart = 0;
    scored.forEach((session, index) => {
      const previous = scored[index - 1];
      if (previous && daysBetween(previous.date, session.date) > STAGNATION_ACTIVE_DAYS) {
        restart = index;
      }
    });
    const sessions = scored.slice(restart);
    const last = sessions.at(-1);
    if (!last || sessions.length < STAGNATION_MIN_SESSIONS) continue;
    if (daysBetween(last.date, now) > STAGNATION_ACTIVE_DAYS) continue;

    let best = 0;
    let lastImprovement = 0;
    sessions.forEach((session, index) => {
      if (session.score > best) {
        best = session.score;
        lastImprovement = index;
      }
    });
    const without = sessions.length - 1 - lastImprovement;
    if (without < STAGNATION_SESSIONS) continue;

    // Alternativas fora dos treinos em que o exercício já está.
    const inSameWorkouts = workouts
      .filter((workout) => workout.exercises.some((item) => item.exerciseId === exerciseId))
      .flatMap((workout) => workout.exercises.map((item) => item.exerciseId));
    const options = alternativesFor(exerciseId, inSameWorkouts)
      .slice(0, 2)
      .map((item) => item.name);
    const swap =
      options.length === 0
        ? "Experimente mudar as repetições (ex.: 3×6 com mais carga)."
        : `Experimente trocar por ${options.join(" ou ")}, ou mudar as repetições (ex.: 3×6 com mais carga).`;

    found.push({
      sessions: without,
      note: {
        id: `stagnation:${exerciseId}`,
        kind: "stagnation",
        text: `${exerciseName(exerciseId)} sem evoluir há ${String(without)} sessões (${formatLoad(last.bestLoadKg, "kg")}). ${swap}`,
      },
    });
  }
  return found.sort((a, b) => b.sessions - a.sessions).map((item) => item.note);
}

function progressNote(
  history: Map<string, ExerciseSession[]>,
  now: Date,
  stagnated: ReadonlySet<string>,
): CoachNote | null {
  let top: { exerciseId: string; gain: number } | null = null;
  for (const [exerciseId, sessions] of history) {
    // Não comemora e alerta o mesmo exercício ao mesmo tempo.
    if (stagnated.has(exerciseId)) continue;
    let before = 0;
    let after = 0;
    for (const session of sessions) {
      const age = daysBetween(session.date, now);
      if (age < 0 || age > 2 * PROGRESS_WINDOW_DAYS) continue;
      if (age <= PROGRESS_WINDOW_DAYS) after = Math.max(after, session.score);
      else before = Math.max(before, session.score);
    }
    if (before <= 0 || after <= 0) continue;
    const gain = after / before - 1;
    if (gain >= PROGRESS_MIN_GAIN && (top === null || gain > top.gain)) top = { exerciseId, gain };
  }
  if (!top) return null;
  return {
    id: `progress:${top.exerciseId}`,
    kind: "progress",
    text: `${exerciseName(top.exerciseId)}: +${String(Math.round(top.gain * 100))}% em 4 semanas. Bom ritmo!`,
  };
}

/** Todas as observações que valem agora, na ordem de prioridade. */
export function coachNotes(
  runs: readonly WorkoutRun[],
  workouts: readonly Workout[],
  now: Date,
): CoachNote[] {
  const history = historyByExercise(runs);
  const below = belowTargetNotes(history, now);
  const stagnation = stagnationNotes(history, workouts, now);
  const stagnated = new Set(stagnation.map((note) => note.id.slice("stagnation:".length)));
  const progress = progressNote(history, now, stagnated);
  return [
    longStreakNote(runs, now),
    ...below.filter((note) => note.kind === "fatigue"),
    ...stagnation,
    ...below.filter((note) => note.kind === "belowTarget"),
    progress,
  ].filter((note): note is CoachNote => note !== null);
}

/** Observação → segunda-feira (ISO) em que volta a aparecer, ou `null` para nunca mais. */
export type Dismissals = Readonly<Record<string, string | null>>;

const MAX_VISIBLE = 3;
const dismissalsKey = (userId: string | null) => `gymeasy.coach.${userId ?? "local"}`;

export function loadDismissals(userId: string | null): Dismissals {
  try {
    const raw = window.localStorage.getItem(dismissalsKey(userId));
    const value: unknown = raw === null ? null : JSON.parse(raw);
    return value !== null && typeof value === "object" && !Array.isArray(value)
      ? (value as Dismissals)
      : {};
  } catch {
    return {};
  }
}

/** "Entendi" esconde até a próxima segunda; "Não mostrar de novo" esconde para sempre. */
export function dismissNote(userId: string | null, id: string, forever: boolean, now: Date): void {
  const nextWeek = weekStart(now);
  nextWeek.setDate(nextWeek.getDate() + 7);
  const next = { ...loadDismissals(userId), [id]: forever ? null : nextWeek.toISOString() };
  try {
    window.localStorage.setItem(dismissalsKey(userId), JSON.stringify(next));
  } catch {
    // Armazenamento indisponível: a observação volta na próxima abertura.
  }
}

/** Tira as observações dispensadas que ainda valem e limita a 3. */
export function visibleNotes(
  notes: readonly CoachNote[],
  dismissals: Dismissals,
  now: Date,
): CoachNote[] {
  return notes
    .filter((note) => {
      if (!(note.id in dismissals)) return true;
      const until = dismissals[note.id];
      return typeof until === "string" && now.getTime() >= new Date(until).getTime();
    })
    .slice(0, MAX_VISIBLE);
}
