import { describe, expect, it } from "vitest";
import { alternativesFor, EXERCISE_LIBRARY, MUSCLE_GROUPS } from "../src/catalog.js";

describe("catálogo de exercícios", () => {
  it("tem ids únicos e pelo menos 55 exercícios", () => {
    const ids = EXERCISE_LIBRARY.map((exercise) => exercise.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(EXERCISE_LIBRARY.length).toBeGreaterThanOrEqual(55);
  });

  it("mantém os 6 exercícios originais (histórico)", () => {
    const original: Record<string, string> = {
      supino: "Supino reto",
      crucifixo: "Crucifixo",
      remada: "Remada curvada",
      agachamento: "Agachamento livre",
      "leg-press": "Leg press",
      rosca: "Rosca direta com halteres",
    };
    for (const [id, name] of Object.entries(original)) {
      expect(EXERCISE_LIBRARY.find((exercise) => exercise.id === id)?.name).toBe(name);
    }
  });

  it("cada grupo tem de 5 a 12 exercícios e todo exercício está num grupo", () => {
    expect(MUSCLE_GROUPS).toEqual([
      "Peito",
      "Costas",
      "Pernas",
      "Glúteos",
      "Ombros",
      "Bíceps",
      "Tríceps",
      "Abdômen",
    ]);
    for (const group of MUSCLE_GROUPS) {
      const count = EXERCISE_LIBRARY.filter((exercise) => exercise.muscleGroup === group).length;
      expect(count, group).toBeGreaterThanOrEqual(5);
      expect(count, group).toBeLessThanOrEqual(12);
    }
    for (const exercise of EXERCISE_LIBRARY) {
      expect(MUSCLE_GROUPS).toContain(exercise.muscleGroup);
    }
  });
});

describe("alternativesFor", () => {
  it("devolve exercícios do mesmo grupo, sem o próprio", () => {
    const alternatives = alternativesFor("supino");
    expect(alternatives.length).toBeGreaterThanOrEqual(4);
    expect(alternatives.every((exercise) => exercise.muscleGroup === "Peito")).toBe(true);
    expect(alternatives.map((exercise) => exercise.id)).not.toContain("supino");
  });

  it("exclui os ids pedidos", () => {
    expect(alternativesFor("supino", ["crucifixo"]).map((exercise) => exercise.id)).not.toContain(
      "crucifixo",
    );
  });

  it("põe primeiro as alternativas que trabalham os mesmos músculos", () => {
    const rosca = alternativesFor("rosca").map((exercise) => exercise.id);
    expect(rosca.indexOf("rosca-punho")).toBe(rosca.length - 1);
    const agachamento = alternativesFor("agachamento").map((exercise) => exercise.id);
    expect(agachamento[0]).toBe("leg-press");
    for (const id of ["cadeira-adutora", "panturrilha-sentada", "panturrilha"]) {
      expect(agachamento.indexOf(id), id).toBeGreaterThan(agachamento.indexOf("hack"));
    }
  });

  it("id desconhecido não tem alternativas", () => {
    expect(alternativesFor("nao-existe")).toEqual([]);
  });
});

describe("catálogo: músculos detalhados", () => {
  it("tem os exercícios novos dos músculos detalhados", () => {
    const novos: Record<string, string> = {
      "panturrilha-sentada": "Pernas",
      "panturrilha-leg-press": "Pernas",
      "cadeira-adutora": "Pernas",
      "agachamento-sumo": "Pernas",
      hiperextensao: "Costas",
      "rosca-punho": "Bíceps",
      "rosca-inversa": "Bíceps",
      "rotacao-externa": "Ombros",
      "prancha-lateral": "Abdômen",
    };
    for (const [id, group] of Object.entries(novos)) {
      expect(EXERCISE_LIBRARY.find((exercise) => exercise.id === id)?.muscleGroup, id).toBe(group);
    }
  });
});
