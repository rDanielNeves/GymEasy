// Tamanho de um treino (exercícios, séries, minutos) e uma dica de como dividi-lo quando
// passa do limite. Regras fixas, sem IA, como o coach.
import { MUSCLE_GROUPS, type Exercise, type Workout } from "@gymeasy/shared";

/** 40 s de execução + 90 s de descanso (o padrão do cronômetro). */
export const SECONDS_PER_SET = 130;
export const LONG_WORKOUT_MINUTES = 60;

export interface WorkoutLoad {
  readonly exercises: number;
  readonly sets: number;
  readonly minutes: number;
  /** Grupos do treino, do que tem mais séries para o que tem menos. */
  readonly groups: string[];
}

/** Minutos estimados, arredondados para 5. */
function minutesFor(sets: number): number {
  return Math.round((sets * SECONDS_PER_SET) / 60 / 5) * 5;
}

function groupOrder(group: string): number {
  const index = MUSCLE_GROUPS.indexOf(group);
  return index === -1 ? MUSCLE_GROUPS.length : index;
}

/** Séries por grupo. Exercícios fora do catálogo ficam de fora. */
function setsByGroup(workout: Workout, exercises: readonly Exercise[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const item of workout.exercises) {
    const group = exercises.find((exercise) => exercise.id === item.exerciseId)?.muscleGroup;
    if (group) totals.set(group, (totals.get(group) ?? 0) + item.plannedSets);
  }
  return totals;
}

export function workoutLoad(workout: Workout, exercises: readonly Exercise[]): WorkoutLoad {
  const totals = setsByGroup(workout, exercises);
  const sets = [...totals.values()].reduce((sum, value) => sum + value, 0);
  const groups = [...totals.entries()]
    .sort((a, b) => b[1] - a[1] || groupOrder(a[0]) - groupOrder(b[0]))
    .map(([group]) => group);
  return { exercises: workout.exercises.length, sets, minutes: minutesFor(sets), groups };
}

/** ["a", "b", "c"] → "a, b e c". */
export function joinPt(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1] ?? ""}`;
}

/** Dica para um treino longo, ou null se ele não passa do limite. */
export function splitTip(
  workout: Workout,
  others: readonly Workout[],
  exercises: readonly Exercise[],
): string | null {
  const load = workoutLoad(workout, exercises);
  if (load.minutes <= LONG_WORKOUT_MINUTES) return null;
  const totals = setsByGroup(workout, exercises);

  // 1. Grupos que outro treino já cobre.
  const rest = others.filter((other) => other.id !== workout.id);
  const coveredBy = new Map<string, string[]>();
  for (const group of totals.keys()) {
    const names = rest
      .filter((other) => setsByGroup(other, exercises).has(group))
      .map((other) => other.name);
    if (names.length > 0) coveredBy.set(group, names);
  }
  if (coveredBy.size > 0 && coveredBy.size < totals.size) {
    const groups = [...coveredBy.keys()].sort((a, b) => groupOrder(a) - groupOrder(b));
    const names = [...new Set(groups.flatMap((group) => coveredBy.get(group) ?? []))];
    const remaining = [...totals.entries()]
      .filter(([group]) => !coveredBy.has(group))
      .reduce((sum, [, sets]) => sum + sets, 0);
    return (
      `${joinPt(groups)} já estão em ${joinPt(names.map((name) => `"${name}"`))}. ` +
      `Sem eles, este treino cai para ${String(remaining)} séries, ~${String(minutesFor(remaining))} min.`
    );
  }

  // 2. Dois grupos ou mais: dividir em dois.
  if (load.groups.length >= 2) {
    const [first, ...restGroups] = load.groups;
    return `Divida em dois: ${first ?? ""} num dia, ${joinPt(restGroups)} em outro.`;
  }

  // 3. Menos séries por exercício, se isso de fato encurta o treino.
  const reduced = workout.exercises.length * 3;
  if (reduced < load.sets) {
    return `Reduza para 3 séries por exercício: fica com ${String(reduced)} séries, ~${String(minutesFor(reduced))} min.`;
  }

  // 4. Já são poucas séries por exercício: tirar exercícios, do último para o primeiro.
  let sets = load.sets;
  let removed = 0;
  for (const item of [...workout.exercises].reverse()) {
    if (minutesFor(sets) <= LONG_WORKOUT_MINUTES) break;
    sets -= item.plannedSets;
    removed++;
  }
  return `Tire ${count(removed, "exercício", "exercícios")} para ficar em ~${String(minutesFor(sets))} min.`;
}

function count(value: number, one: string, many: string): string {
  return `${String(value)} ${value === 1 ? one : many}`;
}
