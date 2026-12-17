import { musclesOf } from "./muscles.js";
import type { LoadType } from "./progression.js";
import type { Exercise } from "./types.js";

/** Grupos musculares do catálogo, na ordem em que aparecem nas telas. */
export const MUSCLE_GROUPS: readonly string[] = [
  "Peito",
  "Costas",
  "Pernas",
  "Glúteos",
  "Ombros",
  "Bíceps",
  "Tríceps",
  "Abdômen",
];

const LOWER_BODY = new Set(["Pernas", "Glúteos"]);

function exercise(
  id: string,
  name: string,
  muscleGroup: string,
  loadType: LoadType = "total",
): Exercise {
  return {
    id,
    name,
    muscleGroup,
    bodyPart: LOWER_BODY.has(muscleGroup) ? "lower" : "upper",
    loadType,
  };
}

/**
 * Catálogo de exercícios disponível para todos os usuários. Exercícios do mesmo
 * grupo são alternativas entre si. Os ids nunca mudam: o histórico aponta para eles.
 */
export const EXERCISE_LIBRARY: readonly Exercise[] = [
  // Peito
  exercise("supino", "Supino reto", "Peito"),
  exercise("crucifixo", "Crucifixo", "Peito", "per_side"),
  exercise("supino-halteres", "Supino reto com halteres", "Peito", "per_side"),
  exercise("supino-inclinado", "Supino inclinado", "Peito"),
  exercise("supino-inclinado-halteres", "Supino inclinado com halteres", "Peito", "per_side"),
  exercise("supino-maquina", "Supino na máquina", "Peito"),
  exercise("crossover", "Crossover na polia", "Peito", "per_side"),
  exercise("flexao", "Flexão de braços", "Peito"),
  // Costas
  exercise("remada", "Remada curvada", "Costas"),
  exercise("puxada-frente", "Puxada frontal", "Costas"),
  exercise("puxada-fechada", "Puxada com triângulo", "Costas"),
  exercise("remada-baixa", "Remada baixa", "Costas"),
  exercise("remada-unilateral", "Remada unilateral com halter", "Costas", "per_side"),
  exercise("remada-maquina", "Remada na máquina", "Costas"),
  exercise("barra-fixa", "Barra fixa", "Costas"),
  exercise("pullover-polia", "Pullover na polia", "Costas"),
  exercise("hiperextensao", "Hiperextensão lombar", "Costas"),
  // Pernas
  exercise("agachamento", "Agachamento livre", "Pernas"),
  exercise("leg-press", "Leg press", "Pernas"),
  exercise("hack", "Agachamento no hack", "Pernas"),
  exercise("cadeira-extensora", "Cadeira extensora", "Pernas"),
  exercise("mesa-flexora", "Mesa flexora", "Pernas"),
  exercise("afundo", "Afundo com halteres", "Pernas", "per_side"),
  exercise("agachamento-bulgaro", "Agachamento búlgaro", "Pernas", "per_side"),
  exercise("panturrilha", "Panturrilha em pé", "Pernas"),
  exercise("panturrilha-sentada", "Panturrilha sentada", "Pernas"),
  exercise("panturrilha-leg-press", "Panturrilha no leg press", "Pernas"),
  exercise("cadeira-adutora", "Cadeira adutora", "Pernas"),
  exercise("agachamento-sumo", "Agachamento sumô", "Pernas"),
  // Glúteos
  exercise("elevacao-pelvica", "Elevação pélvica", "Glúteos"),
  exercise("stiff", "Stiff", "Glúteos"),
  exercise("levantamento-terra", "Levantamento terra", "Glúteos"),
  exercise("cadeira-abdutora", "Cadeira abdutora", "Glúteos"),
  exercise("gluteo-polia", "Glúteo na polia", "Glúteos", "per_side"),
  exercise("elevacao-pelvica-unilateral", "Elevação pélvica unilateral", "Glúteos", "per_side"),
  // Ombros
  exercise("desenvolvimento-halteres", "Desenvolvimento com halteres", "Ombros", "per_side"),
  exercise("desenvolvimento-barra", "Desenvolvimento com barra", "Ombros"),
  exercise("desenvolvimento-maquina", "Desenvolvimento na máquina", "Ombros"),
  exercise("elevacao-lateral", "Elevação lateral", "Ombros", "per_side"),
  exercise("elevacao-frontal", "Elevação frontal", "Ombros", "per_side"),
  exercise("crucifixo-invertido", "Crucifixo invertido", "Ombros", "per_side"),
  exercise("encolhimento", "Encolhimento", "Ombros"),
  exercise("rotacao-externa", "Rotação externa na polia", "Ombros", "per_side"),
  // Bíceps
  exercise("rosca", "Rosca direta com halteres", "Bíceps", "per_side"),
  exercise("rosca-barra", "Rosca direta com barra", "Bíceps"),
  exercise("rosca-martelo", "Rosca martelo", "Bíceps", "per_side"),
  exercise("rosca-alternada", "Rosca alternada", "Bíceps", "per_side"),
  exercise("rosca-scott", "Rosca Scott", "Bíceps"),
  exercise("rosca-polia", "Rosca na polia", "Bíceps"),
  exercise("rosca-concentrada", "Rosca concentrada", "Bíceps", "per_side"),
  exercise("rosca-punho", "Rosca de punho", "Bíceps"),
  exercise("rosca-inversa", "Rosca inversa", "Bíceps"),
  // Tríceps
  exercise("triceps-polia", "Tríceps na polia", "Tríceps"),
  exercise("triceps-corda", "Tríceps na corda", "Tríceps"),
  exercise("triceps-testa", "Tríceps testa", "Tríceps"),
  exercise("triceps-frances", "Tríceps francês", "Tríceps"),
  exercise("mergulho", "Mergulho nas paralelas", "Tríceps"),
  exercise("triceps-coice", "Tríceps coice", "Tríceps", "per_side"),
  exercise("supino-fechado", "Supino fechado", "Tríceps"),
  // Abdômen
  exercise("abdominal", "Abdominal no solo", "Abdômen"),
  exercise("prancha", "Prancha", "Abdômen"),
  exercise("elevacao-pernas", "Elevação de pernas", "Abdômen"),
  exercise("abdominal-polia", "Abdominal na polia", "Abdômen"),
  exercise("abdominal-obliquo", "Abdominal oblíquo", "Abdômen"),
  exercise("abdominal-maquina", "Abdominal na máquina", "Abdômen"),
  exercise("prancha-lateral", "Prancha lateral", "Abdômen"),
];

export function isKnownExercise(exerciseId: string): boolean {
  return EXERCISE_LIBRARY.some((item) => item.id === exerciseId);
}

/** Quanto dois exercícios se parecem: principais em comum valem 2, qualquer músculo em comum 1. */
function similarity(a: string, b: string): number {
  const first = musclesOf(a);
  const second = musclesOf(b);
  if (!first || !second) return 0;
  const all = (map: typeof first) => [...map.primary, ...map.secondary];
  const primary = first.primary.filter((id) => second.primary.includes(id)).length;
  const any = all(first).filter((id) => all(second).includes(id)).length;
  return primary * 2 + any;
}

/**
 * Outros exercícios do mesmo grupo muscular, sem o próprio e sem os de `exclude`. Os que
 * trabalham os mesmos músculos vêm primeiro; empate na ordem do catálogo.
 */
export function alternativesFor(exerciseId: string, exclude: readonly string[] = []): Exercise[] {
  const current = EXERCISE_LIBRARY.find((item) => item.id === exerciseId);
  if (!current) return [];
  return EXERCISE_LIBRARY.filter(
    (item) =>
      item.muscleGroup === current.muscleGroup &&
      item.id !== exerciseId &&
      !exclude.includes(item.id),
  )
    .map((item, index) => ({ item, index, score: similarity(exerciseId, item.id) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item);
}
