// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "../src/api.js";
import {
  applyActions,
  classifyFailure,
  loadLastUser,
  loadOutbox,
  loadSnapshot,
  rememberUser,
  saveOutbox,
  saveSnapshot,
  type SendOutcome,
} from "../src/state/outbox.js";
import type { Action } from "../src/state/store.js";
import { ANA, EMPTY_DATA } from "./fake-api.js";

const entry = { id: "m-1", type: "waist" as const, date: "2026-12-01", value: 80 };
const run = {
  id: "r-1",
  workoutId: "w-1",
  workoutName: "A",
  startedAt: "2026-12-01T10:00:00.000Z",
  exercises: [],
};
const workout = { id: "w-1", name: "A", muscleGroup: "Peito", exercises: [] };

const finishRun: Action = { type: "finishRun", run };
const addMeasurement: Action = { type: "addMeasurement", entry };
const deleteRun: Action = { type: "deleteRun", runId: "r-1" };
const saveWorkout: Action = { type: "saveWorkout", workout };

afterEach(() => {
  localStorage.clear();
});

describe("classifyFailure", () => {
  const cases: [string, Action, unknown, SendOutcome][] = [
    ["sessão sem rede", finishRun, new ApiError("x", 0), "retry"],
    ["sessão 503", finishRun, new ApiError("x", 503), "retry"],
    ["sessão 401", finishRun, new ApiError("x", 401), "signedOut"],
    ["sessão 409", finishRun, new ApiError("x", 409), "sent"],
    ["sessão 404 (treino excluído)", finishRun, new ApiError("x", 404), "rejected"],
    ["medida 409", addMeasurement, new ApiError("x", 409), "sent"],
    ["medida 400", addMeasurement, new ApiError("x", 400), "rejected"],
    ["exclusão 404", deleteRun, new ApiError("x", 404), "sent"],
    ["treino 404", saveWorkout, new ApiError("x", 404), "rejected"],
    ["erro desconhecido", finishRun, new Error("x"), "retry"],
  ];
  it.each(cases)("%s", (_name, action, error, expected) => {
    expect(classifyFailure(action, error)).toBe(expected);
  });
});

describe("fila persistida", () => {
  it("guarda por usuário", () => {
    saveOutbox("u-1", [finishRun, addMeasurement]);
    expect(loadOutbox("u-1")).toEqual([finishRun, addMeasurement]);
    expect(loadOutbox("u-2")).toEqual([]);
  });

  it("JSON corrompido vira vazio", () => {
    localStorage.setItem("gymeasy.outbox.u-1", "{");
    localStorage.setItem("gymeasy.snapshot.u-1", "{");
    expect(loadOutbox("u-1")).toEqual([]);
    expect(loadSnapshot("u-1")).toBeNull();
  });
});

describe("retrato e último usuário", () => {
  it("snapshot ida e volta", () => {
    saveSnapshot("u-1", EMPTY_DATA);
    expect(loadSnapshot("u-1")).toEqual(EMPTY_DATA);
  });

  it("aplica ações da fila sobre o retrato", () => {
    const data = applyActions(EMPTY_DATA, [addMeasurement]);
    expect(data.measurements).toContainEqual(entry);
    expect(data).not.toHaveProperty("exercises");
  });

  it("lembra e esquece o usuário", () => {
    rememberUser(ANA);
    expect(loadLastUser()).toEqual(ANA);
    rememberUser(null);
    expect(loadLastUser()).toBeNull();
  });
});
