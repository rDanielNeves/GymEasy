import type { Workout } from "@gymeasy/shared";
import { useStore } from "../state/store.js";
import { LONG_WORKOUT_MINUTES, splitTip, workoutLoad } from "../state/workload.js";

function count(value: number, one: string, many: string): string {
  return `${String(value)} ${value === 1 ? one : many}`;
}

/** Tamanho do treino (exercícios, séries, minutos) e, se passar de 60 min, uma dica de divisão. */
export function WorkloadSummary({ workout }: { readonly workout: Workout }) {
  const { state } = useStore();
  const load = workoutLoad(workout, state.exercises);
  const tip =
    load.minutes > LONG_WORKOUT_MINUTES ? splitTip(workout, state.workouts, state.exercises) : null;

  return (
    <>
      <p className="hint">
        {count(load.exercises, "exercício", "exercícios")} · {count(load.sets, "série", "séries")} ·
        ~{String(load.minutes)} min
      </p>
      {tip ? (
        <p className="warning" role="note">
          Treino longo (~{String(load.minutes)} min). {tip}
        </p>
      ) : null}
    </>
  );
}
