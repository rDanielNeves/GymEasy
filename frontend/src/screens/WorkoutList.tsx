import { useStore } from "../state/store.js";
import type { Workout } from "../state/types.js";
import { ConfirmDelete } from "./ConfirmDelete.js";
import { HowTo } from "./HowTo.js";
import { WorkloadSummary } from "./WorkloadSummary.js";

interface WorkoutListProps {
  readonly onStart: (workoutId: string) => void;
  readonly onEdit: (workoutId: string) => void;
  readonly onNew: () => void;
  readonly onPlan?: () => void;
}

export function WorkoutList({ onStart, onEdit, onNew, onPlan }: WorkoutListProps) {
  const { state, dispatch } = useStore();

  const groups = new Map<string, Workout[]>();
  for (const workout of state.workouts) {
    const list = groups.get(workout.muscleGroup) ?? [];
    list.push(workout);
    groups.set(workout.muscleGroup, list);
  }

  return (
    <section>
      <h2>Treinos</h2>
      <HowTo
        steps={[
          "Os treinos aparecem agrupados pelo grupo muscular.",
          "Toque em Iniciar sessão para registrar um treino.",
          "Toque em Editar para mudar exercícios, séries ou metas.",
          "Toque em Excluir para apagar um treino que não usa mais.",
        ]}
      />
      <div className="actions">
        <button type="button" onClick={onNew}>
          Novo treino
        </button>
        {onPlan ? (
          <button type="button" className="secondary" onClick={onPlan}>
            Montar plano pronto
          </button>
        ) : null}
      </div>

      {groups.size === 0 ? <p>Nenhum treino cadastrado.</p> : null}

      {[...groups.entries()].map(([group, workouts]) => (
        <section key={group} className="group" aria-labelledby={`group-${group}`}>
          <h3 id={`group-${group}`}>{group}</h3>
          <ul className="list">
            {workouts.map((workout) => (
              <li key={workout.id} className="card">
                <strong>{workout.name}</strong>
                <WorkloadSummary workout={workout} />
                <div className="actions">
                  <button
                    type="button"
                    aria-label={`Iniciar sessão: ${workout.name}`}
                    onClick={() => {
                      onStart(workout.id);
                    }}
                  >
                    Iniciar sessão
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    aria-label={`Editar ${workout.name}`}
                    onClick={() => {
                      onEdit(workout.id);
                    }}
                  >
                    Editar
                  </button>
                  <ConfirmDelete
                    what={workout.name}
                    detail="As sessões já feitas continuam no histórico."
                    onConfirm={() => {
                      dispatch({ type: "deleteWorkout", workoutId: workout.id });
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
