import { MUSCLES, type Workout, type WorkoutRun } from "@gymeasy/shared";
import { describe, expect, it } from "vitest";
import { levelInRange } from "../src/state/bodymap.js";
import { idealMuscles, realMuscles, type MuscleStatus } from "../src/state/muscles.js";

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

function run(startedAt: string, items: readonly [string, number[]][]): WorkoutRun {
  return {
    id: startedAt,
    workoutId: "A",
    workoutName: "A",
    startedAt,
    exercises: items.map(([exerciseId, reps]) => ({
      exerciseId,
      plannedSets: reps.length,
      targetReps: 12,
      targetLoadKg: 20,
      sets: reps.map((value, index) => ({ setNumber: index + 1, reps: value, loadKg: 20 })),
    })),
  };
}

const of = (list: readonly MuscleStatus[], id: string) => list.find((item) => item.muscle === id);

describe("idealMuscles", () => {
  it("devolve os 36 músculos na ordem do desenho", () => {
    expect(idealMuscles([], 3).map((item) => item.muscle)).toEqual(MUSCLES.map((m) => m.id));
  });

  it("principal conta 1 série e secundário ½", () => {
    const list = idealMuscles([workout("A", [["supino", 4]])], 1);
    expect(of(list, "peitest")?.sets).toBe(4);
    expect(of(list, "deltant")?.sets).toBe(2);
    expect(of(list, "tricepslat")?.sets).toBe(2);
    expect(of(list, "dorsal")).toMatchObject({ sets: 0, level: "none" });
  });

  it("usa o fator meta ÷ número de treinos", () => {
    const list = idealMuscles([workout("A", [["supino", 4]])], 3);
    expect(of(list, "peitest")).toMatchObject({ sets: 12, percent: 120, level: "ok" });
  });

  it("arredonda só no fim e calcula o nível sobre o arredondado", () => {
    // Tríceps lateral (médio, meta 6): ½ × 5 séries = 2,5 → 3.
    const list = idealMuscles([workout("A", [["supino", 5]])], 1);
    expect(of(list, "tricepslat")).toMatchObject({ sets: 3, percent: 50, level: "below" });
  });

  it("ignora exercício fora do catálogo", () => {
    const list = idealMuscles([workout("A", [["nao-existe", 4]])], 1);
    expect(list.every((item) => item.sets === 0)).toBe(true);
  });
});

describe("faixa por tamanho", () => {
  it("levelInRange nas bordas", () => {
    expect(levelInRange(0, 4, 8)).toBe("none");
    expect(levelInRange(1, 4, 8)).toBe("low");
    expect(levelInRange(2, 4, 8)).toBe("below");
    expect(levelInRange(4, 4, 8)).toBe("ok");
    expect(levelInRange(8, 4, 8)).toBe("ok");
    expect(levelInRange(9, 4, 8)).toBe("high");
  });

  it("músculo pequeno usa a meta 4", () => {
    const list = idealMuscles([workout("A", [["rotacao-externa", 2]])], 1);
    expect(of(list, "infra")).toMatchObject({
      sets: 2,
      percent: 50,
      level: "below",
      target: 4,
      max: 8,
    });
  });
});

describe("realMuscles", () => {
  // Sábado, 10/01/2026: a semana começa na segunda, 05/01.
  const now = new Date(2026, 0, 10, 12);

  it("conta só séries com repetições, na semana de segunda a domingo", () => {
    const runs = [
      run(new Date(2026, 0, 8, 18).toISOString(), [["supino", [10, 10, 0]]]),
      run(new Date(2026, 0, 4, 18).toISOString(), [["supino", [10, 10, 10]]]),
    ];
    const list = realMuscles(runs, now);
    expect(of(list, "peitest")?.sets).toBe(2);
    expect(of(list, "deltant")?.sets).toBe(1);
  });

  it("ignora exercício fora do catálogo", () => {
    const runs = [run(new Date(2026, 0, 8, 18).toISOString(), [["nao-existe", [10]]])];
    expect(realMuscles(runs, now).every((item) => item.sets === 0)).toBe(true);
  });
});
