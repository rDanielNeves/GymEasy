// @vitest-environment jsdom
import type { WorkoutRun } from "@gymeasy/shared";
import { afterEach, describe, expect, it } from "vitest";
import { loadWeeklyGoal, saveWeeklyGoal, weekStart, weeklyProgress } from "../src/state/weekly.js";

// 12/01/2026 é segunda-feira. Datas no horário do aparelho.
const at = (day: number, hour = 10, minute = 0) => new Date(2026, 0, day, hour, minute);

function run(date: Date, id = date.toISOString()): WorkoutRun {
  return { id, workoutId: "w-1", workoutName: "A", startedAt: date.toISOString(), exercises: [] };
}

function runsOn(...days: number[]): WorkoutRun[] {
  return days.map((day, index) => run(at(day), `r-${String(day)}-${String(index)}`));
}

afterEach(() => {
  localStorage.clear();
});

describe("weekStart", () => {
  it("domingo à noite ainda é a semana que começou na segunda", () => {
    expect(weekStart(at(18, 23, 30))).toEqual(new Date(2026, 0, 12));
  });

  it("segunda 00:00 já é semana nova", () => {
    expect(weekStart(at(19, 0, 0))).toEqual(new Date(2026, 0, 19));
  });
});

describe("weeklyProgress", () => {
  it("sessão de domingo 23:30 conta naquela semana e não na seguinte", () => {
    const runs = [run(at(18, 23, 30))];
    expect(weeklyProgress(runs, 3, at(18, 23, 59)).done).toBe(1);
    expect(weeklyProgress(runs, 3, at(19, 8, 0)).done).toBe(0);
  });

  it("conta a sequência de semanas que bateram a meta", () => {
    const past = runsOn(5, 6, 7, 12, 13, 14);
    expect(weeklyProgress([...past, ...runsOn(19)], 3, at(20))).toEqual({
      done: 1,
      goal: 3,
      streak: 2,
    });
    expect(weeklyProgress([...past, ...runsOn(19, 20, 21)], 3, at(21, 20)).streak).toBe(3);
  });

  it("semana passada abaixo da meta zera a sequência", () => {
    expect(weeklyProgress(runsOn(5, 6, 7, 12, 13, 19), 3, at(20)).streak).toBe(0);
  });
});

describe("meta guardada", () => {
  it("sem valor guardado, usa o número de treinos entre 2 e 6", () => {
    expect(loadWeeklyGoal("u-1", 4)).toBe(4);
    expect(loadWeeklyGoal("u-1", 0)).toBe(2);
    expect(loadWeeklyGoal("u-1", 9)).toBe(6);
  });

  it.each(["abc", "0", "99", "{"])("valor inválido %s usa o padrão", (stored) => {
    localStorage.setItem("gymeasy.weeklyGoal.u-1", stored);
    expect(loadWeeklyGoal("u-1", 3)).toBe(3);
  });

  it("guarda por usuário", () => {
    saveWeeklyGoal("u-1", 5);
    expect(loadWeeklyGoal("u-1", 3)).toBe(5);
    expect(loadWeeklyGoal("u-2", 3)).toBe(3);
  });
});
