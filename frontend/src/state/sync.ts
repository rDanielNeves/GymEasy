import type { Api } from "../api.js";
import type { Action } from "./store.js";

/** Envia ao servidor a mudança que a ação acabou de aplicar na tela. */
export function persistAction(api: Api, action: Action): Promise<void> {
  switch (action.type) {
    case "saveWorkout":
      return api.saveWorkout(action.workout);
    case "finishRun":
      return api.saveRun(action.run);
    case "addMeasurement":
      return api.addMeasurement(action.entry);
    case "deleteWorkout":
      return api.deleteWorkout(action.workoutId);
    case "deleteRun":
      return api.deleteRun(action.runId);
    case "deleteMeasurement":
      return api.deleteMeasurement(action.measurementId);
    case "decideLoad":
      return api.decideLoad({
        workoutId: action.workoutId,
        exerciseId: action.exerciseId,
        loadKg: action.loadKg,
        at: action.at,
      });
    case "saveNote":
      return api.saveNote(action.exerciseId, action.text);
    case "refuseSuggestion":
      return api.decideLoad({
        workoutId: action.workoutId,
        exerciseId: action.exerciseId,
        loadKg: null,
        at: action.at,
      });
  }
}
