// Músculos do boneco anatômico e quais músculos cada exercício do catálogo trabalha.
// Principal conta 1 série para o músculo; secundário conta ½.
import { EXERCISE_LIBRARY } from "./catalog.js";
import type { Exercise } from "./types.js";

export type MuscleId =
  | "ecm"
  | "trapsup"
  | "trapmed"
  | "trapinf"
  | "deltant"
  | "deltlat"
  | "deltpost"
  | "peitclav"
  | "peitest"
  | "serratil"
  | "infra"
  | "redondo"
  | "dorsal"
  | "lombar"
  | "biceps"
  | "braquial"
  | "tricepslong"
  | "tricepslat"
  | "braquiorr"
  | "flexores"
  | "extensores"
  | "reto"
  | "obliquo"
  | "glutmed"
  | "glutmax"
  | "tfl"
  | "sartorio"
  | "adutores"
  | "retofem"
  | "vastolat"
  | "vastomed"
  | "bicfem"
  | "semit"
  | "tibial"
  | "gastro"
  | "soleo";

/** Tamanho do músculo: define a faixa de séries por semana. */
export type MuscleSize = "large" | "medium" | "small";

export const MUSCLE_RANGE: Readonly<Record<MuscleSize, { target: number; max: number }>> = {
  large: { target: 10, max: 20 },
  medium: { target: 6, max: 12 },
  small: { target: 4, max: 8 },
};

export interface Muscle {
  readonly id: MuscleId;
  readonly size: MuscleSize;
  readonly name: string;
  /** O que o músculo faz, numa frase. */
  readonly fn: string;
  /** Só para músculos sem exercício próprio no catálogo. */
  readonly note?: string;
}

const NO_OWN = "Não costuma ter exercício próprio na academia.";

const LARGE: readonly MuscleId[] = [
  "peitclav",
  "peitest",
  "dorsal",
  "glutmax",
  "retofem",
  "vastolat",
  "vastomed",
  "bicfem",
  "semit",
];
const SMALL: readonly MuscleId[] = [
  "ecm",
  "infra",
  "braquial",
  "braquiorr",
  "flexores",
  "extensores",
  "tfl",
  "serratil",
  "sartorio",
  "tibial",
];

function sizeOf(id: MuscleId): MuscleSize {
  if (LARGE.includes(id)) return "large";
  return SMALL.includes(id) ? "small" : "medium";
}

/** Na ordem do desenho: de cima para baixo. */
const BASE: readonly Omit<Muscle, "size">[] = [
  { id: "ecm", name: "Esternocleidomastoideo", fn: "Gira e inclina a cabeça.", note: NO_OWN },
  { id: "trapsup", name: "Trapézio, parte de cima", fn: "Eleva os ombros." },
  { id: "trapmed", name: "Trapézio, parte do meio", fn: "Junta as escápulas." },
  { id: "trapinf", name: "Trapézio, parte de baixo", fn: "Desce as escápulas." },
  { id: "deltant", name: "Deltoide anterior", fn: "Leva o braço para a frente." },
  { id: "deltlat", name: "Deltoide lateral", fn: "Abre o braço para o lado." },
  { id: "deltpost", name: "Deltoide posterior", fn: "Leva o braço para trás." },
  {
    id: "peitclav",
    name: "Peitoral maior, parte de cima",
    fn: "Empurra o braço para a frente e para cima.",
  },
  {
    id: "peitest",
    name: "Peitoral maior, parte do meio e de baixo",
    fn: "Empurra o braço à frente e o fecha sobre o peito.",
  },
  {
    id: "serratil",
    name: "Serrátil anterior",
    fn: "Leva a escápula à frente, como num soco.",
    note: "Não tem exercício próprio: trabalha junto na flexão de braços e no pullover.",
  },
  { id: "infra", name: "Infraespinhal", fn: "Gira o braço para fora e protege o ombro." },
  { id: "redondo", name: "Redondo maior", fn: "Puxa o braço para baixo e para trás." },
  { id: "dorsal", name: "Latíssimo do dorso (dorsal)", fn: "Puxa o braço para baixo e para trás." },
  { id: "lombar", name: "Eretores da espinha (lombar)", fn: "Mantêm a coluna reta." },
  { id: "biceps", name: "Bíceps braquial", fn: "Dobra o cotovelo e vira a palma para cima." },
  { id: "braquial", name: "Braquial", fn: "Dobra o cotovelo em qualquer pegada." },
  {
    id: "tricepslong",
    name: "Tríceps, cabeça longa",
    fn: "Estende o cotovelo e leva o braço para trás.",
  },
  { id: "tricepslat", name: "Tríceps, cabeça lateral", fn: "Estende o cotovelo." },
  { id: "braquiorr", name: "Braquiorradial", fn: "Dobra o cotovelo com a mão de lado." },
  { id: "flexores", name: "Flexores do antebraço", fn: "Fecham a mão e dobram o punho." },
  { id: "extensores", name: "Extensores do antebraço", fn: "Abrem a mão e estendem o punho." },
  { id: "reto", name: "Reto abdominal", fn: "Dobra o tronco para a frente." },
  { id: "obliquo", name: "Oblíquo externo", fn: "Gira e inclina o tronco." },
  { id: "glutmed", name: "Glúteo médio", fn: "Abre a perna e firma o quadril." },
  { id: "glutmax", name: "Glúteo máximo", fn: "Estende o quadril: te levanta da agachada." },
  { id: "tfl", name: "Tensor da fáscia lata", fn: "Abre e gira a coxa para dentro." },
  {
    id: "sartorio",
    name: "Sartório",
    fn: "Dobra quadril e joelho; é o músculo mais longo do corpo.",
    note: "Não tem exercício próprio: trabalha junto no afundo e no agachamento búlgaro.",
  },
  { id: "adutores", name: "Adutores", fn: "Fecham as pernas." },
  { id: "retofem", name: "Reto femoral (quadríceps)", fn: "Estende o joelho e levanta a coxa." },
  { id: "vastolat", name: "Vasto lateral (quadríceps)", fn: "Estende o joelho." },
  { id: "vastomed", name: "Vasto medial (quadríceps)", fn: "Estende o joelho e firma a patela." },
  { id: "bicfem", name: "Bíceps femoral (posterior)", fn: "Dobra o joelho e estende o quadril." },
  {
    id: "semit",
    name: "Semitendinoso (posterior)",
    fn: "Dobra o joelho e gira a perna para dentro.",
  },
  {
    id: "tibial",
    name: "Tibial anterior",
    fn: "Levanta a ponta do pé.",
    note: "Não costuma ter exercício próprio na academia; trabalha ao caminhar e correr.",
  },
  { id: "gastro", name: "Gastrocnêmio (panturrilha)", fn: "Põe você na ponta do pé." },
  { id: "soleo", name: "Sóleo (panturrilha)", fn: "Ponta do pé com o joelho dobrado." },
];

export const MUSCLES: readonly Muscle[] = BASE.map((muscle) => ({
  ...muscle,
  size: sizeOf(muscle.id),
}));

/** Meta e máximo de séries por semana do músculo. */
export function muscleRange(id: MuscleId): { target: number; max: number } {
  return MUSCLE_RANGE[sizeOf(id)];
}

export interface ExerciseMuscles {
  readonly primary: readonly MuscleId[];
  readonly secondary: readonly MuscleId[];
}

const map = (primary: MuscleId[], secondary: MuscleId[] = []): ExerciseMuscles => ({
  primary,
  secondary,
});

const QUADS: MuscleId[] = ["retofem", "vastolat", "vastomed"];
const PRESS: MuscleId[] = ["deltant", "tricepslat"];
const SHOULDER_PRESS = map(["deltant", "deltlat"], ["tricepslat", "trapsup"]);
const CURL = map(["biceps"], ["braquial", "braquiorr"]);

/** Músculos de cada exercício do catálogo, pelo id do exercício. */
export const EXERCISE_MUSCLES: Readonly<Record<string, ExerciseMuscles>> = {
  // Peito
  supino: map(["peitest"], PRESS),
  crucifixo: map(["peitest"], ["peitclav", "deltant"]),
  "supino-halteres": map(["peitest"], PRESS),
  "supino-inclinado": map(["peitclav"], PRESS),
  "supino-inclinado-halteres": map(["peitclav"], PRESS),
  "supino-maquina": map(["peitest"], PRESS),
  crossover: map(["peitest"], ["peitclav", "deltant"]),
  flexao: map(["peitest"], ["deltant", "tricepslat", "serratil", "reto"]),
  // Costas
  remada: map(["dorsal", "trapmed"], ["deltpost", "biceps", "lombar", "redondo"]),
  "puxada-frente": map(["dorsal", "redondo"], ["biceps", "braquial", "trapinf"]),
  "puxada-fechada": map(["dorsal"], ["redondo", "biceps", "braquial", "trapinf"]),
  "remada-baixa": map(["dorsal", "trapmed"], ["deltpost", "biceps", "redondo"]),
  "remada-unilateral": map(["dorsal", "redondo"], ["trapmed", "deltpost", "biceps"]),
  "remada-maquina": map(["trapmed", "trapinf"], ["dorsal", "deltpost", "biceps"]),
  "barra-fixa": map(["dorsal", "redondo"], ["biceps", "braquial", "trapinf", "flexores"]),
  "pullover-polia": map(["dorsal"], ["redondo", "serratil", "tricepslong"]),
  hiperextensao: map(["lombar"], ["glutmax", "bicfem", "semit"]),
  // Pernas
  agachamento: map([...QUADS, "glutmax"], ["adutores", "lombar"]),
  "leg-press": map(QUADS, ["glutmax", "adutores"]),
  hack: map(QUADS, ["glutmax"]),
  "cadeira-extensora": map(QUADS),
  "mesa-flexora": map(["bicfem", "semit"], ["gastro"]),
  afundo: map(["vastolat", "vastomed", "glutmax"], ["retofem", "sartorio", "adutores", "glutmed"]),
  "agachamento-bulgaro": map(
    ["vastolat", "vastomed", "glutmax"],
    ["retofem", "sartorio", "adutores", "glutmed"],
  ),
  panturrilha: map(["gastro"], ["soleo"]),
  "panturrilha-sentada": map(["soleo"], ["gastro"]),
  "panturrilha-leg-press": map(["gastro"], ["soleo"]),
  "cadeira-adutora": map(["adutores"]),
  "agachamento-sumo": map(["adutores", "glutmax", "vastomed"], ["vastolat", "retofem", "lombar"]),
  // Glúteos
  "elevacao-pelvica": map(["glutmax"], ["bicfem", "semit", "glutmed"]),
  stiff: map(["bicfem", "semit", "glutmax"], ["lombar"]),
  "levantamento-terra": map(
    ["glutmax", "lombar", "bicfem", "semit"],
    ["vastolat", "vastomed", "trapsup", "flexores"],
  ),
  "cadeira-abdutora": map(["glutmed", "tfl"]),
  "gluteo-polia": map(["glutmax"], ["glutmed", "bicfem"]),
  "elevacao-pelvica-unilateral": map(["glutmax"], ["glutmed", "bicfem", "semit"]),
  // Ombros
  "desenvolvimento-halteres": SHOULDER_PRESS,
  "desenvolvimento-barra": SHOULDER_PRESS,
  "desenvolvimento-maquina": SHOULDER_PRESS,
  "elevacao-lateral": map(["deltlat"], ["trapsup", "deltant"]),
  "elevacao-frontal": map(["deltant"], ["peitclav", "deltlat"]),
  "crucifixo-invertido": map(["deltpost"], ["trapmed", "trapinf", "infra"]),
  encolhimento: map(["trapsup"], ["flexores"]),
  "rotacao-externa": map(["infra"], ["deltpost"]),
  // Bíceps
  rosca: CURL,
  "rosca-barra": CURL,
  "rosca-martelo": map(["braquiorr", "braquial"], ["biceps"]),
  "rosca-alternada": CURL,
  "rosca-scott": map(["biceps", "braquial"]),
  "rosca-polia": map(["biceps"], ["braquial"]),
  "rosca-concentrada": map(["biceps"], ["braquial"]),
  "rosca-punho": map(["flexores"]),
  "rosca-inversa": map(["braquiorr", "extensores"], ["biceps", "braquial"]),
  // Tríceps
  "triceps-polia": map(["tricepslat"], ["tricepslong"]),
  "triceps-corda": map(["tricepslat"], ["tricepslong"]),
  "triceps-testa": map(["tricepslong"], ["tricepslat"]),
  "triceps-frances": map(["tricepslong"], ["tricepslat"]),
  mergulho: map(["tricepslat"], ["peitest", "deltant", "tricepslong"]),
  "triceps-coice": map(["tricepslat"], ["tricepslong"]),
  "supino-fechado": map(["tricepslat"], ["peitest", "deltant", "tricepslong"]),
  // Abdômen
  abdominal: map(["reto"], ["obliquo"]),
  prancha: map(["reto"], ["obliquo"]),
  "elevacao-pernas": map(["reto"], ["obliquo", "retofem"]),
  "abdominal-polia": map(["reto"], ["obliquo"]),
  "abdominal-obliquo": map(["obliquo"], ["reto"]),
  "abdominal-maquina": map(["reto"], ["obliquo"]),
  "prancha-lateral": map(["obliquo"], ["glutmed", "reto"]),
};

export function musclesOf(exerciseId: string): ExerciseMuscles | undefined {
  return Object.hasOwn(EXERCISE_MUSCLES, exerciseId) ? EXERCISE_MUSCLES[exerciseId] : undefined;
}

/** Exercícios do catálogo que trabalham o músculo, na ordem do catálogo. */
export function exercisesForMuscle(muscle: MuscleId): {
  primary: Exercise[];
  secondary: Exercise[];
} {
  return {
    primary: EXERCISE_LIBRARY.filter((item) => musclesOf(item.id)?.primary.includes(muscle)),
    secondary: EXERCISE_LIBRARY.filter((item) => musclesOf(item.id)?.secondary.includes(muscle)),
  };
}
