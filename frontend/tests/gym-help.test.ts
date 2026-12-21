import type { SetRecord, WorkoutRun } from "@gymeasy/shared";
import { describe, expect, it } from "vitest";
import { platesPerSide, usesBar, warmupSets } from "../src/state/gym-help.js";
import { bestLoad, describeSets, lastTime, newRecord } from "../src/state/records.js";

const sets = (...items: [number, number][]): SetRecord[] =>
  items.map(([reps, loadKg], index) => ({ setNumber: index + 1, reps, loadKg }));

function run(
  startedAt: string,
  exerciseId: string,
  list: SetRecord[],
  workoutId = "A",
): WorkoutRun {
  return {
    id: startedAt,
    workoutId,
    workoutName: workoutId,
    startedAt,
    exercises: [{ exerciseId, plannedSets: 3, targetReps: 10, targetLoadKg: 40, sets: list }],
  };
}

describe("última vez", () => {
  it("é a sessão mais recente com o exercício, em qualquer treino, fora de ordem", () => {
    const runs = [
      run("2026-12-10T10:00:00.000Z", "supino", sets([10, 42]), "B"),
      run("2026-12-01T10:00:00.000Z", "supino", sets([10, 40])),
      run("2026-12-12T10:00:00.000Z", "remada", sets([10, 50])),
      run("2026-12-15T10:00:00.000Z", "supino", []), // pulou o exercício
    ];
    expect(lastTime(runs, "supino")).toMatchObject({ startedAt: "2026-12-10T10:00:00.000Z" });
    expect(lastTime(runs, "rosca")).toBeNull();
  });

  it("descreve as séries do jeito mais curto", () => {
    expect(describeSets(sets([10, 40], [10, 40], [10, 40]))).toBe("3×10 com 40 kg");
    expect(describeSets(sets([10, 40], [10, 40], [9, 40]))).toBe("10, 10 e 9 com 40 kg");
    expect(describeSets(sets([10, 40], [8, 42.5]))).toBe("10×40 kg, 8×42,5 kg");
    expect(describeSets(sets([12, 0], [12, 0]))).toBe("2×12 sem carga");
    expect(describeSets(sets([12, 5]))).toBe("1×12 com 5 kg");
  });
});

describe("recorde de carga", () => {
  const runs = [
    run("2026-12-01T10:00:00.000Z", "supino", sets([10, 45])),
    run("2026-12-10T10:00:00.000Z", "supino", sets([10, 40])),
  ];

  it("é a maior carga já feita", () => {
    expect(bestLoad(runs, "supino")).toBe(45);
    expect(bestLoad(runs, "rosca")).toBe(0);
  });

  it("só conta série concluída, válida e acima da marca; a primeira vez não é recorde", () => {
    const row = (load: string, done = true, reps = "5") => ({ load, reps, done });
    expect(newRecord([row("45")], 45)).toBeNull();
    expect(newRecord([row("47.5"), row("46")], 45)).toBe(47.5);
    expect(newRecord([row("50", false)], 45)).toBeNull();
    expect(newRecord([row("50", true, "0")], 45)).toBeNull();
    expect(newRecord([row("9999")], 45)).toBeNull();
    expect(newRecord([row("50")], 0)).toBeNull();
  });
});

describe("aquecimento", () => {
  it("sobe até perto da carga, em passos que existem na academia", () => {
    expect(warmupSets(100, "total")).toEqual([
      { reps: 10, loadKg: 50 },
      { reps: 6, loadKg: 70 },
      { reps: 3, loadKg: 85 },
    ]);
    expect(warmupSets(22, "per_side")).toEqual([
      { reps: 10, loadKg: 11 },
      { reps: 6, loadKg: 15 },
      { reps: 3, loadKg: 18 },
    ]);
  });

  it("com barra, nunca fica abaixo do peso dela nem repete a mesma carga", () => {
    expect(warmupSets(30, "total", 20)).toEqual([
      { reps: 10, loadKg: 20 },
      { reps: 3, loadKg: 25 },
    ]);
    expect(warmupSets(20, "total", 20)).toEqual([]);
  });

  it("carga leve ou sem carga não pede aquecimento", () => {
    expect(warmupSets(0, "total")).toEqual([]);
    expect(warmupSets(15, "total")).toEqual([]);
    expect(warmupSets(6, "per_side")).toEqual([]);
    expect(warmupSets(Number.NaN, "total")).toEqual([]);
  });
});

describe("anilhas", () => {
  it("diz o que pôr de cada lado", () => {
    expect(platesPerSide(60, 20)).toEqual({ plates: [20], totalKg: 60 });
    expect(platesPerSide(82.5, 20)).toEqual({ plates: [25, 5, 1.25], totalKg: 82.5 });
    expect(platesPerSide(140, 20)).toEqual({ plates: [25, 25, 10], totalKg: 140 });
  });

  it("quando não dá exato, mostra o mais perto por baixo", () => {
    expect(platesPerSide(61, 20)).toEqual({ plates: [20], totalKg: 60 });
  });

  it("só a barra, ou menos que ela", () => {
    expect(platesPerSide(20, 20)).toEqual({ plates: [], totalKg: 20 });
    expect(platesPerSide(15, 20)).toBeNull();
    expect(platesPerSide(Number.NaN, 20)).toBeNull();
  });

  it("só nos exercícios com barra", () => {
    expect(usesBar("supino")).toBe(true);
    expect(usesBar("supino-halteres")).toBe(false);
    expect(usesBar("leg-press")).toBe(false);
  });
});
