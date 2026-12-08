import { describe, expect, it } from "vitest";
import {
  validateLoadKg,
  validateMeasurement,
  validateReps,
  validateSetCount,
} from "../src/limits.js";

describe("validateReps", () => {
  it.each([1, 50, 100])("aceita %i repetições", (reps) => {
    expect(validateReps(reps)).toBeNull();
  });

  it.each([0, 101, -1, 1.5, Number.NaN])("rejeita %s repetições", (reps) => {
    expect(validateReps(reps)).not.toBeNull();
  });
});

describe("validateLoadKg", () => {
  it.each([0, 2.5, 500])("aceita carga de %s kg (inclui zero)", (load) => {
    expect(validateLoadKg(load)).toBeNull();
  });

  it.each([-0.5, 500.1, Number.POSITIVE_INFINITY, Number.NaN])("rejeita carga %s", (load) => {
    expect(validateLoadKg(load)).not.toBeNull();
  });
});

describe("validateSetCount", () => {
  it.each([1, 20])("aceita %i séries", (sets) => {
    expect(validateSetCount(sets)).toBeNull();
  });

  it.each([0, 21, 2.5])("rejeita %s séries", (sets) => {
    expect(validateSetCount(sets)).not.toBeNull();
  });
});

describe("validateMeasurement", () => {
  it("aceita valores dentro da faixa do tipo", () => {
    expect(validateMeasurement("body_weight", 80)).toBeNull();
    expect(validateMeasurement("waist", 90)).toBeNull();
  });

  it("rejeita valores fora da faixa do tipo", () => {
    expect(validateMeasurement("body_weight", 19.9)).not.toBeNull();
    expect(validateMeasurement("waist", 251)).not.toBeNull();
  });

  it("aplica faixas diferentes por tipo", () => {
    // 150 é válido para cintura (30 a 250 cm), mas não para braço (10 a 100 cm).
    expect(validateMeasurement("waist", 150)).toBeNull();
    expect(validateMeasurement("arm", 150)).not.toBeNull();
  });
});
