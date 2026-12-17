import { EXERCISE_LIBRARY, type Workout, type WorkoutRun } from "@gymeasy/shared";
import { describe, expect, it } from "vitest";
import {
  bySets,
  idealWeek,
  levelFor,
  percentOf,
  realWeek,
  summaryLine,
  type GroupStatus,
} from "../src/state/bodymap.js";

function workout(id: string, items: readonly [string, number][]): Workout {
  return {
    id,
    name: id,
    muscleGroup: "Peito",
    exercises: items.map(([exerciseId, plannedSets]) => ({
      exerciseId,
      plannedSets,
      targetReps: 12,
      targetLoadKg: 20,
    })),
  };
}

/** Os 5 treinos do Daniel. */
const DANIEL: Workout[] = [
  workout("A", [
    ["supino-inclinado-halteres", 5],
    ["supino", 3],
    ["crucifixo", 4],
    ["elevacao-lateral", 4],
    ["desenvolvimento-maquina", 4],
    ["triceps-polia", 3],
    ["triceps-testa", 3],
    ["triceps-frances", 3],
  ]),
  workout("B", [
    ["puxada-frente", 4],
    ["remada", 4],
    ["remada-baixa", 4],
    ["remada-unilateral", 4],
    ["pullover-polia", 3],
  ]),
  workout("C", [
    ["agachamento", 4],
    ["leg-press", 4],
    ["stiff", 4],
    ["elevacao-pelvica", 4],
    ["cadeira-extensora", 3],
    ["mesa-flexora", 3],
  ]),
  workout("D", [
    ["desenvolvimento-halteres", 4],
    ["elevacao-lateral", 3],
    ["elevacao-frontal", 3],
    ["crucifixo-invertido", 3],
    ["abdominal-polia", 3],
    ["prancha", 3],
  ]),
  workout("E", [
    ["rosca-barra", 3],
    ["rosca-martelo", 3],
    ["rosca-scott", 3],
    ["triceps-corda", 3],
    ["triceps-testa", 3],
    ["mergulho", 4],
  ]),
];

function setsOf(list: readonly GroupStatus[]): Record<string, number> {
  return Object.fromEntries(list.map((item) => [item.group, item.sets]));
}

function run(startedAt: Date, exerciseId: string, reps: readonly number[]): WorkoutRun {
  return {
    id: startedAt.toISOString(),
    workoutId: "A",
    workoutName: "A",
    startedAt: startedAt.toISOString(),
    exercises: [
      {
        exerciseId,
        plannedSets: reps.length,
        targetReps: 10,
        targetLoadKg: 20,
        sets: reps.map((value, index) => ({ setNumber: index + 1, reps: value, loadKg: 20 })),
      },
    ],
  };
}

describe("régua semanal", () => {
  it("classifica as séries em níveis", () => {
    expect([0, 4, 5, 9, 10, 20, 21].map(levelFor)).toEqual([
      "none",
      "low",
      "below",
      "below",
      "ok",
      "ok",
      "high",
    ]);
    expect(percentOf(21)).toBe(210);
  });
});

describe("idealWeek", () => {
  it("soma o plano do Daniel com meta 5 (cada treino uma vez)", () => {
    const ideal = idealWeek(DANIEL, EXERCISE_LIBRARY, 5);
    expect(ideal.map((item) => item.group)).toEqual([
      "Peito",
      "Costas",
      "Pernas",
      "Glúteos",
      "Ombros",
      "Bíceps",
      "Tríceps",
      "Abdômen",
    ]);
    expect(setsOf(ideal)).toEqual({
      Peito: 12,
      Costas: 19,
      Pernas: 14,
      Glúteos: 8,
      Ombros: 21,
      Bíceps: 9,
      Tríceps: 19,
      Abdômen: 6,
    });
    expect(ideal.find((item) => item.group === "Ombros")).toEqual({
      group: "Ombros",
      sets: 21,
      percent: 210,
      level: "high",
    });
    expect(ideal.find((item) => item.group === "Bíceps")?.level).toBe("below");
  });

  it("meta maior que o número de treinos repete os treinos", () => {
    const plan = [workout("P", [["supino", 4]]), workout("C", [["remada", 3]])];
    const ideal = setsOf(idealWeek(plan, EXERCISE_LIBRARY, 6));
    expect(ideal.Peito).toBe(12);
    expect(ideal.Costas).toBe(9);
  });

  it("sem treinos, tudo zerado", () => {
    expect(idealWeek([], EXERCISE_LIBRARY, 5).every((item) => item.sets === 0)).toBe(true);
  });

  it("ignora exercício fora do catálogo", () => {
    const plan = [
      workout("P", [
        ["supino", 4],
        ["nao-existe", 9],
      ]),
    ];
    const ideal = idealWeek(plan, EXERCISE_LIBRARY, 1);
    expect(ideal.reduce((sum, item) => sum + item.sets, 0)).toBe(4);
  });
});

describe("realWeek", () => {
  // Quarta-feira, 16/12/2026, horário local.
  const now = new Date(2026, 11, 16, 12, 0);

  it("conta só séries com repetições", () => {
    const real = setsOf(
      realWeek([run(new Date(2026, 11, 15, 8, 0), "supino", [10, 0, 8])], EXERCISE_LIBRARY, now),
    );
    expect(real.Peito).toBe(2);
  });

  it("a semana começa na segunda 00:00", () => {
    const runs = [
      run(new Date(2026, 11, 13, 23, 30), "supino", [10, 10]),
      run(new Date(2026, 11, 14, 0, 10), "remada", [10, 10, 10]),
    ];
    const real = setsOf(realWeek(runs, EXERCISE_LIBRARY, now));
    expect(real.Peito).toBe(0);
    expect(real.Costas).toBe(3);
  });

  it("ignora exercício fora do catálogo", () => {
    const real = realWeek([run(new Date(2026, 11, 15), "nao-existe", [10])], EXERCISE_LIBRARY, now);
    expect(real.every((item) => item.sets === 0)).toBe(true);
  });
});

describe("ordem e resumo", () => {
  const status = (group: string, sets: number): GroupStatus => ({
    group,
    sets,
    percent: percentOf(sets),
    level: levelFor(sets),
  });

  it("bySets vai do menor para o maior, com empate na ordem dos grupos", () => {
    const list = [status("Ombros", 21), status("Peito", 6), status("Costas", 6)];
    expect(bySets(list).map((item) => item.group)).toEqual(["Peito", "Costas", "Ombros"]);
  });

  it("resumo: excesso primeiro, depois o mais atrasado, senão elogio", () => {
    expect(summaryLine([status("Peito", 12), status("Ombros", 21), status("Abdômen", 6)])).toBe(
      "Ombros passou da faixa: 21 séries (210%).",
    );
    expect(summaryLine([status("Peito", 12), status("Abdômen", 6), status("Bíceps", 9)])).toBe(
      "Abdômen está abaixo: 6 séries (60%).",
    );
    expect(summaryLine([status("Peito", 12), status("Costas", 15)])).toBe(
      "Todos os grupos na faixa. Boa!",
    );
  });

  it("no Real, só olha os grupos do plano e diz que é até agora", () => {
    const real = [status("Peito", 6), status("Pernas", 0), status("Abdômen", 0)];
    const planned = [status("Peito", 12), status("Pernas", 14), status("Abdômen", 0)];
    expect(summaryLine(real, planned)).toBe("Pernas, até agora: 0 de 14 séries planejadas.");
  });
});
