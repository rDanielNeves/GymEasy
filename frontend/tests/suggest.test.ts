import { EXERCISE_LIBRARY, type Workout } from "@gymeasy/shared";
import { describe, expect, it } from "vitest";
import { idealMuscles } from "../src/state/muscles.js";
import {
  laggingMuscle,
  muscleTip,
  suggestedExercise,
  suggestedWorkout,
  withExercise,
} from "../src/state/suggest.js";

function workout(id: string, items: readonly [string, number][]): Workout {
  return {
    id,
    name: `Treino ${id}`,
    muscleGroup: "Peito",
    exercises: items.map(([exerciseId, plannedSets]) => ({
      exerciseId,
      plannedSets,
      targetReps: 10,
      targetLoadKg: 20,
    })),
  };
}

const exercise = (id: string) => {
  const found = EXERCISE_LIBRARY.find((item) => item.id === id);
  if (!found) throw new Error(id);
  return found;
};
/** Todos os exercícios do catálogo com 10 séries, menos os de `skip`: nada fica abaixo da faixa. */
const everything = (skip: readonly string[] = []) =>
  EXERCISE_LIBRARY.filter((item) => !skip.includes(item.id)).map((item): [string, number] => [
    item.id,
    10,
  ]);
const tip = (workouts: readonly Workout[], goal = workouts.length) =>
  muscleTip(idealMuscles(workouts, goal), workouts, EXERCISE_LIBRARY);

describe("laggingMuscle", () => {
  it("escolhe o menor %, no empate a ordem do desenho, e nunca um músculo com nota", () => {
    // Sem nada no plano todos empatam em 0%; o primeiro do desenho tem nota.
    expect(laggingMuscle(idealMuscles([], 3))?.muscle).toBe("trapsup");
  });

  it("sem músculo abaixo da faixa, não há o que sugerir", () => {
    expect(laggingMuscle(idealMuscles([workout("A", everything())], 1))).toBeUndefined();
  });
});

describe("suggestedExercise", () => {
  it("o primeiro principal que não está em nenhum treino", () => {
    expect(suggestedExercise("peitest", [])?.id).toBe("supino");
    expect(suggestedExercise("peitest", [workout("A", [["supino", 3]])])?.id).toBe("crucifixo");
  });

  it("com todos já nos treinos, volta ao primeiro; músculo com nota não tem", () => {
    expect(suggestedExercise("infra", [workout("A", [["rotacao-externa", 3]])])?.id).toBe(
      "rotacao-externa",
    );
    expect(suggestedExercise("ecm", [])).toBeUndefined();
  });
});

describe("suggestedWorkout", () => {
  const pick = (id: string, workouts: readonly Workout[]) =>
    suggestedWorkout(exercise(id), workouts, EXERCISE_LIBRARY)?.id;

  it("o treino que já tem o grupo, com menos séries", () => {
    const a = workout("A", [["supino", 9]]);
    const b = workout("B", [["supino", 4]]);
    const c = workout("C", [["agachamento", 1]]);
    expect(pick("crucifixo", [a, b, c])).toBe("B");
  });

  it("sem treino do grupo, o de menos séries; no empate, o primeiro", () => {
    const a = workout("A", [["supino", 5]]);
    const b = workout("B", [["agachamento", 3]]);
    const c = workout("C", [["remada", 3]]);
    expect(pick("rosca", [a, b, c])).toBe("B");
    expect(pick("rosca", [])).toBeUndefined();
  });

  it("prefere um treino que ainda não tem o exercício", () => {
    const a = workout("A", [["supino", 1]]);
    const b = workout("B", [["remada", 9]]);
    expect(pick("supino", [a, b])).toBe("B");
    expect(pick("supino", [a])).toBe("A");
  });

  it("exercício fora do catálogo nos treinos não quebra", () => {
    expect(pick("rosca", [workout("A", [["nao-existe", 3]])])).toBe("A");
  });
});

describe("muscleTip", () => {
  it("músculo que não aparece no plano", () => {
    expect(tip([workout("A", [["supino", 3]])])?.text).toBe(
      "Trapézio, parte de cima não aparece no plano. Experimente Encolhimento no Treino A.",
    );
  });

  it("músculo abaixo da faixa diz quantas séries faltam", () => {
    // Só o infraespinhal fica atrás: 1 (rotação) de 4.
    const items = everything(["rotacao-externa", "crucifixo-invertido"]);
    const workouts = [workout("A", items), workout("B", [["rotacao-externa", 1]])];
    expect(tip(workouts)?.text).toBe(
      "Infraespinhal está abaixo no plano: 1 de 4 séries. Experimente Rotação externa na polia no Treino A.",
    );
  });

  it("não sugere o que não dá para adicionar: passa para o próximo músculo", () => {
    const items = everything(["rotacao-externa", "crucifixo-invertido"]);
    const only = [workout("A", [...items, ["rotacao-externa", 1]])];
    expect(tip(only)?.status.muscle).not.toBe("infra");
  });

  it("sem treinos não há dica", () => {
    expect(tip([], 3)).toBeUndefined();
  });
});

describe("withExercise", () => {
  it("acrescenta 3 séries de 10, sem carga, no fim, sem mudar o original", () => {
    const original = workout("A", [["supino", 4]]);
    const changed = withExercise(original, "crucifixo");
    expect(changed?.exercises).toEqual([
      ...original.exercises,
      { exerciseId: "crucifixo", plannedSets: 3, targetReps: 10, targetLoadKg: 0 },
    ]);
    expect(original.exercises).toHaveLength(1);
  });

  it("devolve null se o exercício já está no treino", () => {
    expect(withExercise(workout("A", [["supino", 4]]), "supino")).toBeNull();
  });
});
