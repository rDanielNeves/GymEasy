import { describe, expect, it } from "vitest";
import { isKnownExercise } from "../src/catalog.js";
import { validateReps, validateSetCount } from "../src/limits.js";
import { buildPlan, type PlanDays } from "../src/plans.js";

function counter() {
  let next = 0;
  return () => `w-${String(++next)}`;
}

const LETTERS = ["A", "B", "C", "D", "E"];

describe("buildPlan", () => {
  it.each([2, 3, 4, 5] as PlanDays[])("monta %i treinos válidos", (days) => {
    const plan = buildPlan(days, counter());
    expect(plan).toHaveLength(days);
    plan.forEach((workout, index) => {
      expect(workout.id).toBe(`w-${String(index + 1)}`);
      expect(workout.name.startsWith(`Treino ${LETTERS[index] ?? ""} — `)).toBe(true);
      expect(workout.exercises.length).toBeGreaterThanOrEqual(4);
      expect(workout.exercises.length).toBeLessThanOrEqual(6);
      const ids = workout.exercises.map((item) => item.exerciseId);
      expect(new Set(ids).size).toBe(ids.length);
      for (const item of workout.exercises) {
        expect(isKnownExercise(item.exerciseId), item.exerciseId).toBe(true);
        expect(validateSetCount(item.plannedSets)).toBeNull();
        expect(validateReps(item.targetReps)).toBeNull();
        expect(item.targetLoadKg).toBe(0);
      }
    });
  });

  it("no ABC, o treino C é de pernas", () => {
    expect(buildPlan(3, counter())[2]?.muscleGroup).toBe("Pernas");
  });
});
