// Contas de academia: séries de aquecimento e anilhas de cada lado da barra.
import type { LoadType } from "@gymeasy/shared";

export interface WarmupSet {
  readonly reps: number;
  readonly loadKg: number;
}

const WARMUP_STEPS = [
  { reps: 10, share: 0.5 },
  { reps: 6, share: 0.7 },
  { reps: 3, share: 0.85 },
] as const;

/** Menor carga que pede aquecimento e o passo das cargas, no total ou por halter. */
const WARMUP_RULES: Readonly<Record<LoadType, { minKg: number; stepKg: number }>> = {
  total: { minKg: 20, stepKg: 2.5 },
  per_side: { minKg: 8, stepKg: 1 },
};

/** Séries leves antes da carga do dia. Com barra, nenhuma fica abaixo do peso dela. */
export function warmupSets(loadKg: number, loadType: LoadType, barKg = 0): WarmupSet[] {
  const { minKg, stepKg } = WARMUP_RULES[loadType];
  if (!(loadKg >= minKg)) return [];
  const sets: WarmupSet[] = [];
  for (const { reps, share } of WARMUP_STEPS) {
    const rounded = Math.floor((loadKg * share) / stepKg + 1e-9) * stepKg;
    const load = Math.max(barKg, rounded);
    if (load < loadKg && load > (sets.at(-1)?.loadKg ?? 0)) sets.push({ reps, loadKg: load });
  }
  return sets;
}

const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

export interface PlateSetup {
  /** Anilhas de um lado, da maior para a menor. */
  readonly plates: readonly number[];
  /** Carga montada, com a barra; menor que a pedida quando não dá exato. */
  readonly totalKg: number;
}

/** Anilhas de cada lado para a carga total; null se ela é menor que a barra. */
export function platesPerSide(totalKg: number, barKg: number): PlateSetup | null {
  if (!(totalKg >= barKg)) return null;
  let missing = (totalKg - barKg) / 2;
  const plates: number[] = [];
  for (const plate of PLATES_KG) {
    while (missing >= plate - 1e-9) {
      plates.push(plate);
      missing -= plate;
    }
  }
  return { plates, totalKg: barKg + 2 * plates.reduce((sum, plate) => sum + plate, 0) };
}

const BAR_EXERCISES: ReadonlySet<string> = new Set([
  "supino",
  "supino-inclinado",
  "supino-fechado",
  "remada",
  "agachamento",
  "elevacao-pelvica",
  "stiff",
  "levantamento-terra",
  "desenvolvimento-barra",
  "rosca-barra",
  "rosca-scott",
  "rosca-inversa",
  "triceps-testa",
]);

export const usesBar = (exerciseId: string): boolean => BAR_EXERCISES.has(exerciseId);

export const BAR_WEIGHTS_KG = [20, 15, 12, 10, 8, 6] as const;
const BAR_KEY = "gymeasy.bar";

export function loadBarKg(): number {
  try {
    const saved = Number(window.localStorage.getItem(BAR_KEY));
    return BAR_WEIGHTS_KG.find((weight) => weight === saved) ?? BAR_WEIGHTS_KG[0];
  } catch {
    return BAR_WEIGHTS_KG[0];
  }
}

export function saveBarKg(barKg: number): void {
  try {
    window.localStorage.setItem(BAR_KEY, String(barKg));
  } catch {
    // Armazenamento indisponível: vale só para esta sessão.
  }
}
