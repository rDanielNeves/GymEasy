import { EXERCISE_LIBRARY } from "./catalog.js";
import type { Workout } from "./types.js";

/** Quantos dias por semana o plano pronto cobre. */
export type PlanDays = 2 | 3 | 4 | 5;

/** Exercício composto (vários músculos): 4×8. Isolado: 3×12. */
const COMPOUND = new Set([
  "supino",
  "supino-inclinado-halteres",
  "supino-maquina",
  "flexao",
  "puxada-frente",
  "remada",
  "remada-baixa",
  "remada-unilateral",
  "desenvolvimento-halteres",
  "agachamento",
  "leg-press",
  "stiff",
  "elevacao-pelvica",
  "mergulho",
]);

interface PlanDay {
  readonly title: string;
  readonly exercises: readonly string[];
}

const SPLITS: Readonly<Record<PlanDays, readonly PlanDay[]>> = {
  2: [
    {
      title: "Superiores",
      exercises: [
        "supino",
        "puxada-frente",
        "desenvolvimento-halteres",
        "remada-baixa",
        "rosca-barra",
        "triceps-polia",
      ],
    },
    {
      title: "Inferiores",
      exercises: [
        "agachamento",
        "leg-press",
        "stiff",
        "cadeira-extensora",
        "mesa-flexora",
        "panturrilha",
      ],
    },
  ],
  3: [
    {
      title: "Peito, ombros e tríceps",
      exercises: [
        "supino",
        "supino-inclinado-halteres",
        "desenvolvimento-halteres",
        "elevacao-lateral",
        "triceps-corda",
      ],
    },
    {
      title: "Costas e bíceps",
      exercises: ["puxada-frente", "remada", "remada-baixa", "rosca-barra", "rosca-martelo"],
    },
    {
      title: "Pernas e glúteos",
      exercises: [
        "agachamento",
        "leg-press",
        "stiff",
        "cadeira-extensora",
        "mesa-flexora",
        "panturrilha",
      ],
    },
  ],
  4: [
    {
      title: "Peito e tríceps",
      exercises: [
        "supino",
        "supino-inclinado-halteres",
        "crossover",
        "triceps-corda",
        "triceps-testa",
      ],
    },
    {
      title: "Costas e bíceps",
      exercises: ["puxada-frente", "remada", "remada-unilateral", "rosca-barra", "rosca-martelo"],
    },
    {
      title: "Pernas e glúteos",
      exercises: [
        "agachamento",
        "leg-press",
        "elevacao-pelvica",
        "cadeira-extensora",
        "mesa-flexora",
        "panturrilha",
      ],
    },
    {
      title: "Ombros e abdômen",
      exercises: [
        "desenvolvimento-halteres",
        "elevacao-lateral",
        "crucifixo-invertido",
        "encolhimento",
        "abdominal-polia",
        "prancha",
      ],
    },
  ],
  5: [
    {
      title: "Peito",
      exercises: ["supino", "supino-inclinado-halteres", "supino-maquina", "crossover", "flexao"],
    },
    {
      title: "Costas",
      exercises: ["puxada-frente", "remada", "remada-baixa", "remada-unilateral", "pullover-polia"],
    },
    {
      title: "Pernas e glúteos",
      exercises: [
        "agachamento",
        "leg-press",
        "stiff",
        "elevacao-pelvica",
        "cadeira-extensora",
        "mesa-flexora",
      ],
    },
    {
      title: "Ombros e abdômen",
      exercises: [
        "desenvolvimento-halteres",
        "elevacao-lateral",
        "elevacao-frontal",
        "crucifixo-invertido",
        "abdominal-polia",
        "prancha",
      ],
    },
    {
      title: "Bíceps e tríceps",
      exercises: [
        "rosca-barra",
        "rosca-martelo",
        "rosca-scott",
        "triceps-corda",
        "triceps-testa",
        "mergulho",
      ],
    },
  ],
};

const LETTERS = ["A", "B", "C", "D", "E"];

/** Monta a divisão pronta (AB a ABCDE), com carga 0 para a pessoa preencher. */
export function buildPlan(days: PlanDays, newId: () => string): Workout[] {
  return SPLITS[days].map((day, index) => {
    const first = EXERCISE_LIBRARY.find((item) => item.id === day.exercises[0]);
    return {
      id: newId(),
      name: `Treino ${LETTERS[index] ?? ""} — ${day.title}`,
      muscleGroup: first?.muscleGroup ?? "",
      exercises: day.exercises.map((exerciseId) => {
        const compound = COMPOUND.has(exerciseId);
        return {
          exerciseId,
          plannedSets: compound ? 4 : 3,
          targetReps: compound ? 8 : 12,
          targetLoadKg: 0,
        };
      }),
    };
  });
}
