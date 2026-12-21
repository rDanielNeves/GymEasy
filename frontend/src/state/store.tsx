import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type Dispatch,
  type ReactNode,
} from "react";
import { decisionKey } from "./selectors.js";
import { createSampleState } from "./sample-data.js";
import type { AppState, MeasurementEntry, Workout, WorkoutRun } from "./types.js";

export type Action =
  | { readonly type: "saveWorkout"; readonly workout: Workout }
  | { readonly type: "finishRun"; readonly run: WorkoutRun }
  | { readonly type: "addMeasurement"; readonly entry: MeasurementEntry }
  | { readonly type: "deleteWorkout"; readonly workoutId: string }
  | { readonly type: "deleteRun"; readonly runId: string }
  | { readonly type: "deleteMeasurement"; readonly measurementId: string }
  /** Texto vazio apaga a anotação do exercício. */
  | { readonly type: "saveNote"; readonly exerciseId: string; readonly text: string }
  | {
      readonly type: "decideLoad";
      readonly workoutId: string;
      readonly exerciseId: string;
      readonly loadKg: number;
      readonly at: string;
    }
  | {
      readonly type: "refuseSuggestion";
      readonly workoutId: string;
      readonly exerciseId: string;
      readonly at: string;
    };

export function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "saveWorkout": {
      const exists = state.workouts.some((workout) => workout.id === action.workout.id);
      const workouts = exists
        ? state.workouts.map((workout) =>
            workout.id === action.workout.id ? action.workout : workout,
          )
        : [...state.workouts, action.workout];
      return { ...state, workouts };
    }
    case "finishRun":
      return { ...state, runs: [...state.runs, action.run] };
    case "addMeasurement":
      return { ...state, measurements: [...state.measurements, action.entry] };
    case "deleteWorkout": {
      // As sessões ficam no histórico; só as decisões de carga do treino vão embora.
      const prefix = decisionKey(action.workoutId, "");
      const decidedAt = Object.fromEntries(
        Object.entries(state.decidedAt).filter(([key]) => !key.startsWith(prefix)),
      );
      return {
        ...state,
        workouts: state.workouts.filter((workout) => workout.id !== action.workoutId),
        decidedAt,
      };
    }
    case "deleteRun":
      return { ...state, runs: state.runs.filter((run) => run.id !== action.runId) };
    case "deleteMeasurement":
      return {
        ...state,
        measurements: state.measurements.filter((entry) => entry.id !== action.measurementId),
      };
    case "saveNote": {
      const others = Object.entries(state.notes ?? {}).filter(([id]) => id !== action.exerciseId);
      const notes = Object.fromEntries(
        action.text === "" ? others : [...others, [action.exerciseId, action.text]],
      );
      return { ...state, notes };
    }
    case "decideLoad": {
      // Aceitar ou ajustar: a meta do treino passa a ser a carga decidida pelo usuário.
      const workouts = state.workouts.map((workout) =>
        workout.id !== action.workoutId
          ? workout
          : {
              ...workout,
              exercises: workout.exercises.map((item) =>
                item.exerciseId === action.exerciseId
                  ? { ...item, targetLoadKg: action.loadKg }
                  : item,
              ),
            },
      );
      const key = decisionKey(action.workoutId, action.exerciseId);
      return { ...state, workouts, decidedAt: { ...state.decidedAt, [key]: action.at } };
    }
    case "refuseSuggestion": {
      const key = decisionKey(action.workoutId, action.exerciseId);
      return { ...state, decidedAt: { ...state.decidedAt, [key]: action.at } };
    }
  }
}

interface StoreValue {
  readonly state: AppState;
  readonly dispatch: Dispatch<Action>;
  readonly now: () => Date;
}

const StoreContext = createContext<StoreValue | null>(null);

interface StoreProviderProps {
  readonly children: ReactNode;
  readonly initialState?: AppState;
  readonly now?: () => Date;
  /** Chamado depois que cada ação é aplicada; usado para salvar no servidor. */
  readonly onAction?: (action: Action) => void;
  /**
   * Dados recarregados do servidor. Ao mudar, substituem o estado sem remontar
   * as telas: o que a pessoa está fazendo (como uma sessão aberta) continua.
   */
  readonly refreshed?: AppState | null;
}

type StoreAction = Action | { readonly type: "replaceAll"; readonly state: AppState };

function storeReducer(state: AppState, action: StoreAction): AppState {
  return action.type === "replaceAll" ? action.state : appReducer(state, action);
}

export function StoreProvider({
  children,
  initialState,
  now = () => new Date(),
  onAction,
  refreshed,
}: StoreProviderProps) {
  const [state, applyAction] = useReducer(
    storeReducer,
    undefined,
    () => initialState ?? createSampleState(now()),
  );
  useEffect(() => {
    if (refreshed) applyAction({ type: "replaceAll", state: refreshed });
  }, [refreshed]);
  const dispatch = useCallback(
    (action: Action) => {
      applyAction(action);
      onAction?.(action);
    },
    [onAction],
  );
  const value = useMemo(() => ({ state, dispatch, now }), [state, dispatch, now]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore deve ser usado dentro de StoreProvider");
  return value;
}
