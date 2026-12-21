export const REPS_MIN = 1;
export const REPS_MAX = 100;
export const LOAD_MIN_KG = 0;
export const LOAD_MAX_KG = 500;
export const SETS_MIN = 1;
export const SETS_MAX = 20;
/** Tamanho máximo da anotação de um exercício. */
export const NOTE_MAX_LENGTH = 200;

export type MeasurementType = "body_weight" | "waist" | "arm";

export interface MeasurementRange {
  readonly min: number;
  readonly max: number;
  readonly unit: "kg" | "cm";
}

// ASSUNÇÃO: o pedido não definiu as faixas de medidas por tipo.
// Valores provisórios para confirmação com o usuário.
export const MEASUREMENT_RANGES: Readonly<Record<MeasurementType, MeasurementRange>> = {
  body_weight: { min: 20, max: 400, unit: "kg" },
  waist: { min: 30, max: 250, unit: "cm" },
  arm: { min: 10, max: 100, unit: "cm" },
};

/** Retorna a mensagem de erro, ou null se o valor é válido. */
export function validateReps(reps: number): string | null {
  if (!Number.isInteger(reps) || reps < REPS_MIN || reps > REPS_MAX) {
    return `repetições devem ser inteiras entre ${String(REPS_MIN)} e ${String(REPS_MAX)}`;
  }
  return null;
}

export function validateLoadKg(loadKg: number): string | null {
  if (!Number.isFinite(loadKg) || loadKg < LOAD_MIN_KG || loadKg > LOAD_MAX_KG) {
    return `carga deve estar entre ${String(LOAD_MIN_KG)} e ${String(LOAD_MAX_KG)} kg`;
  }
  return null;
}

export function validateSetCount(sets: number): string | null {
  if (!Number.isInteger(sets) || sets < SETS_MIN || sets > SETS_MAX) {
    return `séries devem ser inteiras entre ${String(SETS_MIN)} e ${String(SETS_MAX)}`;
  }
  return null;
}

export function validateMeasurement(type: MeasurementType, value: number): string | null {
  const range = MEASUREMENT_RANGES[type];
  if (!Number.isFinite(value) || value < range.min || value > range.max) {
    return `${type} deve estar entre ${String(range.min)} e ${String(range.max)} ${range.unit}`;
  }
  return null;
}
