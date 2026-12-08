import type { Exercise } from "./types.js";

/** Catálogo de exercícios disponível para todos os usuários. */
export const EXERCISE_LIBRARY: readonly Exercise[] = [
  { id: "supino", name: "Supino reto", muscleGroup: "Peito", bodyPart: "upper", loadType: "total" },
  {
    id: "crucifixo",
    name: "Crucifixo",
    muscleGroup: "Peito",
    bodyPart: "upper",
    loadType: "per_side",
  },
  {
    id: "remada",
    name: "Remada curvada",
    muscleGroup: "Costas",
    bodyPart: "upper",
    loadType: "total",
  },
  {
    id: "agachamento",
    name: "Agachamento livre",
    muscleGroup: "Pernas",
    bodyPart: "lower",
    loadType: "total",
  },
  {
    id: "leg-press",
    name: "Leg press",
    muscleGroup: "Pernas",
    bodyPart: "lower",
    loadType: "total",
  },
  {
    id: "rosca",
    name: "Rosca direta com halteres",
    muscleGroup: "Bíceps",
    bodyPart: "upper",
    loadType: "per_side",
  },
];

export function isKnownExercise(exerciseId: string): boolean {
  return EXERCISE_LIBRARY.some((exercise) => exercise.id === exerciseId);
}
