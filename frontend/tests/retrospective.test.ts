// @vitest-environment jsdom
import { EXERCISE_LIBRARY, type Workout, type WorkoutRun } from "@gymeasy/shared";
import { afterEach, describe, expect, it } from "vitest";
import {
  dismissRetro,
  loadRetroDismissed,
  pastReviews,
  reviewForHome,
  reviewMonth,
} from "../src/state/retrospective.js";

afterEach(() => {
  window.localStorage.clear();
});

function workout(id: string, exerciseId: string, sets: number): Workout {
  return {
    id,
    name: id,
    muscleGroup: "Peito",
    exercises: [{ exerciseId, plannedSets: sets, targetReps: 10, targetLoadKg: 20 }],
  };
}

// Plano: Peito 4 séries e Glúteos 4 séries; meta 2 → ideal semanal 4 e 4.
// Novembro tem 30 dias: ideal do mês 4 × 30 ÷ 7 ≈ 17,14 por grupo; 9 treinos esperados.
const PLAN = [workout("P", "supino", 4), workout("G", "stiff", 4)];
const GOAL = 2;

function run(date: Date, sets: Record<string, number> = {}): WorkoutRun {
  return {
    id: date.toISOString(),
    workoutId: "P",
    workoutName: "P",
    startedAt: date.toISOString(),
    exercises: Object.entries(sets).map(([exerciseId, count]) => ({
      exerciseId,
      plannedSets: count,
      targetReps: 10,
      targetLoadKg: 20,
      sets: Array.from({ length: count }, (_, index) => ({
        setNumber: index + 1,
        reps: 10,
        loadKg: 20,
      })),
    })),
  };
}

/** `sessions` treinos em novembro; as séries vão nos dois primeiros. */
function november(sessions: number, peito: number, gluteos: number): WorkoutRun[] {
  return Array.from({ length: sessions }, (_, index) =>
    run(
      new Date(2026, 10, index + 2, 10),
      index === 0 ? { supino: peito } : index === 1 ? { stiff: gluteos } : {},
    ),
  );
}

/** Um treino antigo (setembro): novembro não é o primeiro mês, então conta o mês inteiro. */
const OLD = run(new Date(2026, 8, 1, 10));
const review = (runs: WorkoutRun[], plan: Workout[] = PLAN) =>
  reviewMonth([OLD, ...runs], plan, EXERCISE_LIBRARY, GOAL, 2026, 10);

describe("reviewMonth", () => {
  it("conta treinos, compara com o plano e nomeia o mês", () => {
    const result = review(november(9, 17, 10));
    expect(result.key).toBe("2026-11");
    expect(result.label).toBe("novembro de 2026");
    expect(result.sessions).toBe(9);
    expect(result.expectedSessions).toBe(9);
    expect(result.groups.find((item) => item.group === "Glúteos")).toEqual({
      group: "Glúteos",
      real: 10,
      ideal: 17,
      percent: 58,
    });
    expect(result.groups.find((item) => item.group === "Costas")?.percent).toBeNull();
    // Peito 99% e Glúteos 58%: nenhum passou de 100%, então ninguém é "mais treinado".
    expect(result.top).toEqual([]);
    expect(result.bottom).toEqual(["Glúteos", "Peito"]);
  });

  it("um grupo não aparece em mais e menos treinados ao mesmo tempo", () => {
    const result = review(november(9, 26, 10));
    expect(result.top).toEqual(["Peito"]);
    expect(result.bottom).toEqual(["Glúteos"]);
  });

  it("no primeiro mês, conta a partir do primeiro treino", () => {
    // Começou em 24/11: 7 dias de novembro → 2 treinos esperados com meta 2.
    const runs = [24, 26, 28].map((day) =>
      run(new Date(2026, 10, day, 10), { supino: 2, stiff: 2 }),
    );
    const result = reviewMonth(runs, PLAN, EXERCISE_LIBRARY, GOAL, 2026, 10);
    expect(result.expectedSessions).toBe(2);
    expect(result.groups.find((item) => item.group === "Peito")?.ideal).toBe(4);
    expect(result.tip).not.toMatch(/treinos esperados/);
  });

  it("regra 1: poucos treinos", () => {
    expect(review(november(5, 17, 17)).tip).toBe(
      "Você fez 5 de 9 treinos esperados. Tente manter 2 por semana: a frequência pesa mais que qualquer ajuste.",
    );
  });

  it("regra 2: grupo abaixo de 70% do plano, citando um exercício dele", () => {
    expect(review(november(9, 17, 10)).tip).toBe(
      "Glúteos ficou em 58% do plano. Priorize no próximo mês e não pule o Stiff.",
    );
  });

  it("regra 3: grupo acima de 130% do plano", () => {
    expect(review(november(9, 26, 17)).tip).toBe(
      "Peito passou do plano (152%). Alivie um pouco para recuperar melhor.",
    );
  });

  it("regra 4: mês equilibrado", () => {
    expect(review(november(9, 17, 18)).tip).toBe(
      "Mês equilibrado! Destaque para Glúteos (105% do plano).",
    );
  });

  it("sem plano: nada de %, nem grupo na dica, nem NaN", () => {
    const result = review(november(9, 17, 10), []);
    expect(result.groups.every((item) => item.percent === null)).toBe(true);
    expect(result.top).toEqual([]);
    expect(result.bottom).toEqual([]);
    expect(result.tip).toBe(
      "Mês com 9 treinos. Monte um plano para comparar cada grupo com o ideal.",
    );
    expect(JSON.stringify(result)).not.toMatch(/NaN|Infinity/);
  });
});

describe("quando e onde aparece", () => {
  const runs = [
    run(new Date(2026, 9, 20, 10), { supino: 3 }),
    ...november(9, 17, 10),
    run(new Date(2026, 11, 2, 10), { supino: 3 }),
  ];
  const home = (now: Date, dismissed: string | null, list = runs) =>
    reviewForHome(list, PLAN, EXERCISE_LIBRARY, GOAL, now, dismissed);

  it("na Início, do dia 1 ao 7, o mês anterior", () => {
    expect(home(new Date(2026, 11, 5, 9), null)?.key).toBe("2026-11");
    expect(home(new Date(2026, 11, 8, 9), null)).toBeNull();
  });

  it("dispensada ou sem sessão no mês anterior, não aparece", () => {
    expect(home(new Date(2026, 11, 5, 9), "2026-11")).toBeNull();
    expect(home(new Date(2026, 11, 5, 9), null, runs.slice(0, 1))).toBeNull();
  });

  it("no Histórico, os meses anteriores com sessão, do mais recente para o mais antigo", () => {
    const list = pastReviews(runs, PLAN, EXERCISE_LIBRARY, GOAL, new Date(2026, 11, 17));
    expect(list.map((item) => item.key)).toEqual(["2026-11", "2026-10"]);
  });

  it("a dispensa fica guardada por pessoa", () => {
    expect(loadRetroDismissed("u-1")).toBeNull();
    dismissRetro("u-1", "2026-11");
    expect(loadRetroDismissed("u-1")).toBe("2026-11");
    expect(loadRetroDismissed("u-2")).toBeNull();
  });
});
