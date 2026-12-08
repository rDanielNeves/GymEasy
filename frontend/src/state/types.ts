import type { Exercise, UserData } from "@gymeasy/shared";

export type {
  Exercise,
  MeasurementEntry,
  RunExercise,
  Workout,
  WorkoutExercise,
  WorkoutRun,
} from "@gymeasy/shared";

/** Estado da tela: os dados do usuário mais o catálogo de exercícios. */
export interface AppState extends UserData {
  readonly exercises: readonly Exercise[];
}
