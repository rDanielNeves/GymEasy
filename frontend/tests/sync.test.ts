import { describe, expect, it } from "vitest";
import { persistAction } from "../src/state/sync.js";
import { fakeApi } from "./fake-api.js";

describe("sincronização das ações com o servidor", () => {
  it("treino, sessão e medida vão para as rotas próprias", async () => {
    const api = fakeApi();
    const workout = { id: "w-1", name: "A", muscleGroup: "Peito", exercises: [] };
    const run = {
      id: "r-1",
      workoutId: "w-1",
      workoutName: "A",
      startedAt: "2026-12-01T10:00:00.000Z",
      exercises: [],
    };
    const entry = { id: "m-1", type: "waist" as const, date: "2026-12-01", value: 80 };

    await persistAction(api, { type: "saveWorkout", workout });
    await persistAction(api, { type: "finishRun", run });
    await persistAction(api, { type: "addMeasurement", entry });

    expect(api.saveWorkout).toHaveBeenCalledWith(workout);
    expect(api.saveRun).toHaveBeenCalledWith(run);
    expect(api.addMeasurement).toHaveBeenCalledWith(entry);
  });

  it("aceitar envia a carga; recusar envia null", async () => {
    const api = fakeApi();
    const at = "2026-12-01T10:00:00.000Z";
    await persistAction(api, {
      type: "decideLoad",
      workoutId: "w-1",
      exerciseId: "supino",
      loadKg: 42.5,
      at,
    });
    await persistAction(api, {
      type: "refuseSuggestion",
      workoutId: "w-1",
      exerciseId: "supino",
      at,
    });

    expect(api.decideLoad).toHaveBeenNthCalledWith(1, {
      workoutId: "w-1",
      exerciseId: "supino",
      loadKg: 42.5,
      at,
    });
    expect(api.decideLoad).toHaveBeenNthCalledWith(2, {
      workoutId: "w-1",
      exerciseId: "supino",
      loadKg: null,
      at,
    });
  });
});
