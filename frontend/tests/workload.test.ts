import { EXERCISE_LIBRARY, type Workout } from "@gymeasy/shared";
import { describe, expect, it } from "vitest";
import { joinPt, splitTip, workoutLoad } from "../src/state/workload.js";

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

/** O Treino A do Daniel: peito, ombro e tríceps. */
const A = workout("A", [
  ["supino-inclinado-halteres", 5],
  ["supino", 3],
  ["crucifixo", 4],
  ["elevacao-lateral", 4],
  ["desenvolvimento-maquina", 4],
  ["triceps-polia", 3],
  ["triceps-testa", 3],
  ["triceps-frances", 3],
]);
const D = workout("D", [["elevacao-lateral", 3]]);
const E = workout("E", [["triceps-testa", 3]]);

describe("workoutLoad", () => {
  it("conta exercícios, séries, minutos e grupos do mais ao menos treinado", () => {
    expect(workoutLoad(A, EXERCISE_LIBRARY)).toEqual({
      exercises: 8,
      sets: 29,
      minutes: 65,
      groups: ["Peito", "Tríceps", "Ombros"],
    });
  });

  it("ignora nas contas um exercício fora do catálogo", () => {
    const odd = workout("X", [
      ["supino", 3],
      ["nao-existe", 5],
    ]);
    expect(workoutLoad(odd, EXERCISE_LIBRARY)).toEqual({
      exercises: 2,
      sets: 3,
      minutes: 5,
      groups: ["Peito"],
    });
  });
});

describe("splitTip", () => {
  it("treino curto não tem dica", () => {
    const short = workout("S", [
      ["supino", 4],
      ["crucifixo", 4],
      ["supino-inclinado-halteres", 4],
    ]);
    expect(splitTip(short, [], EXERCISE_LIBRARY)).toBeNull();
  });

  it("regra 1: tira os grupos que já estão em outros treinos", () => {
    expect(splitTip(A, [A, D, E], EXERCISE_LIBRARY)).toBe(
      'Ombros e Tríceps já estão em "D" e "E". Sem eles, este treino cai para 12 séries, ~25 min.',
    );
  });

  it("regra 2: com 3 grupos ou mais, divide em dois", () => {
    expect(splitTip(A, [], EXERCISE_LIBRARY)).toBe(
      "Divida em dois: Peito num dia, Tríceps e Ombros em outro.",
    );
  });

  it("regra 1 não vale se nada sobraria: cai na regra seguinte", () => {
    const all = workout("T", [
      ["supino", 4],
      ["crucifixo", 4],
      ["elevacao-lateral", 4],
      ["desenvolvimento-maquina", 4],
      ["triceps-polia", 4],
      ["triceps-testa", 4],
      ["triceps-frances", 5],
    ]);
    const other = workout("O", [
      ["supino", 3],
      ["elevacao-lateral", 3],
      ["triceps-polia", 3],
    ]);
    expect(splitTip(all, [other], EXERCISE_LIBRARY)).toBe(
      "Divida em dois: Tríceps num dia, Peito e Ombros em outro.",
    );
  });

  it("regra 3: um grupo só, reduz para 3 séries por exercício", () => {
    const heavy = workout("P", [
      ["supino", 8],
      ["crucifixo", 8],
      ["supino-inclinado-halteres", 8],
      ["supino", 8],
    ]);
    expect(splitTip(heavy, [], EXERCISE_LIBRARY)).toBe(
      "Reduza para 3 séries por exercício: fica com 12 séries, ~25 min.",
    );
  });
});

describe("splitTip: dicas que de fato encurtam", () => {
  it("com 2 grupos, divide em dois", () => {
    const two = workout(
      "PT",
      Array.from({ length: 10 }, (_, index): [string, number] => [
        index < 5 ? "supino" : "triceps-polia",
        3,
      ]),
    );
    expect(splitTip(two, [], EXERCISE_LIBRARY)).toBe(
      "Divida em dois: Peito num dia, Tríceps em outro.",
    );
  });

  it("um grupo já com poucas séries: sugere tirar exercícios", () => {
    const many = workout(
      "M",
      Array.from({ length: 15 }, (): [string, number] => ["supino", 2]),
    );
    expect(splitTip(many, [], EXERCISE_LIBRARY)).toBe("Tire 1 exercício para ficar em ~60 min.");
  });
});

describe("joinPt", () => {
  it("junta com vírgulas e 'e'", () => {
    expect(joinPt(["a"])).toBe("a");
    expect(joinPt(["a", "b"])).toBe("a e b");
    expect(joinPt(["a", "b", "c"])).toBe("a, b e c");
  });
});
