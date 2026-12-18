import { describe, expect, it } from "vitest";
import { EXERCISE_LIBRARY } from "../src/catalog.js";
import {
  EXERCISE_MUSCLES,
  exercisesForMuscle,
  MUSCLE_RANGE,
  muscleRange,
  MUSCLES,
  musclesOf,
} from "../src/muscles.js";

const ids = new Set(MUSCLES.map((muscle) => muscle.id));

describe("músculos", () => {
  it("são 36, com ids únicos, nome e função", () => {
    expect(MUSCLES).toHaveLength(36);
    expect(ids.size).toBe(36);
    for (const muscle of MUSCLES) {
      expect(muscle.name, muscle.id).not.toBe("");
      expect(muscle.fn, muscle.id).not.toBe("");
    }
  });

  it("todo exercício do catálogo tem mapa válido, com pelo menos um principal", () => {
    for (const exercise of EXERCISE_LIBRARY) {
      const map = musclesOf(exercise.id);
      expect(map, exercise.id).toBeDefined();
      expect(map?.primary.length, exercise.id).toBeGreaterThan(0);
      for (const id of [...(map?.primary ?? []), ...(map?.secondary ?? [])]) {
        expect(ids.has(id), `${exercise.id}: ${id}`).toBe(true);
      }
      const overlap = map?.primary.filter((id) => map.secondary.includes(id));
      expect(overlap, exercise.id).toEqual([]);
    }
  });

  it("o mapa só cita exercícios do catálogo", () => {
    for (const id of Object.keys(EXERCISE_MUSCLES)) {
      expect(
        EXERCISE_LIBRARY.some((exercise) => exercise.id === id),
        id,
      ).toBe(true);
    }
  });

  it("supino reto: peitoral principal; deltoide anterior e tríceps secundários", () => {
    const map = musclesOf("supino");
    expect(map?.primary).toEqual(["peitest"]);
    expect(map?.secondary).toEqual(expect.arrayContaining(["deltant", "tricepslat"]));
  });

  it("esternocleidomastoideo e tibial têm nota e nenhum exercício", () => {
    for (const id of ["ecm", "tibial"] as const) {
      expect(MUSCLES.find((muscle) => muscle.id === id)?.note, id).toBeTruthy();
      const found = exercisesForMuscle(id);
      expect([...found.primary, ...found.secondary], id).toEqual([]);
    }
  });

  it("todo músculo sem nota tem pelo menos um exercício principal", () => {
    for (const muscle of MUSCLES) {
      if (muscle.note) continue;
      expect(exercisesForMuscle(muscle.id).primary.length, muscle.id).toBeGreaterThan(0);
    }
  });

  it("só músculos sem exercício próprio têm nota", () => {
    const withNote = MUSCLES.filter((muscle) => muscle.note).map((muscle) => muscle.id);
    expect(withNote.sort()).toEqual(["ecm", "sartorio", "serratil", "tibial"]);
  });

  it("um exercício desconhecido não tem mapa", () => {
    expect(musclesOf("nao-existe")).toBeUndefined();
  });

  it("cada músculo tem um tamanho e a faixa do tamanho", () => {
    expect(MUSCLE_RANGE).toEqual({
      large: { target: 10, max: 20 },
      medium: { target: 6, max: 12 },
      small: { target: 4, max: 8 },
    });
    const sizes = Object.fromEntries(MUSCLES.map((muscle) => [muscle.id, muscle.size]));
    expect(Object.values(sizes).every((size) => size in MUSCLE_RANGE)).toBe(true);
    expect(MUSCLES.filter((muscle) => muscle.size === "large").map((muscle) => muscle.id)).toEqual([
      "peitclav",
      "peitest",
      "dorsal",
      "glutmax",
      "retofem",
      "vastolat",
      "vastomed",
      "bicfem",
      "semit",
    ]);
    expect(
      MUSCLES.filter((muscle) => muscle.size === "small")
        .map((muscle) => muscle.id)
        .sort(),
    ).toEqual([
      "braquial",
      "braquiorr",
      "ecm",
      "extensores",
      "flexores",
      "infra",
      "sartorio",
      "serratil",
      "tfl",
      "tibial",
    ]);
    expect(muscleRange("deltpost")).toEqual({ target: 6, max: 12 });
  });
});
