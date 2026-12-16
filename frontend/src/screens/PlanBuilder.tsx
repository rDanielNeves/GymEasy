import { buildPlan, EXERCISE_LIBRARY, type PlanDays } from "@gymeasy/shared";
import { useMemo, useState } from "react";
import { useStore } from "../state/store.js";
import { saveWeeklyGoal } from "../state/weekly.js";

const OPTIONS: readonly { readonly days: PlanDays; readonly split: string }[] = [
  { days: 2, split: "AB" },
  { days: 3, split: "ABC" },
  { days: 4, split: "ABCD" },
  { days: 5, split: "ABCDE" },
];

function exerciseName(id: string): string {
  return EXERCISE_LIBRARY.find((item) => item.id === id)?.name ?? id;
}

interface PlanBuilderProps {
  readonly userId: string | null;
  readonly onDone: () => void;
}

/** Monta uma divisão pronta (AB a ABCDE) que a pessoa edita depois. */
export function PlanBuilder({ userId, onDone }: PlanBuilderProps) {
  const { dispatch } = useStore();
  const [days, setDays] = useState<PlanDays>(3);
  const preview = useMemo(() => {
    let next = 0;
    return buildPlan(days, () => `preview-${String(++next)}`);
  }, [days]);

  function create() {
    for (const workout of buildPlan(days, () => crypto.randomUUID())) {
      dispatch({ type: "saveWorkout", workout });
    }
    saveWeeklyGoal(userId, days);
    onDone();
  }

  return (
    <section>
      <h2>Montar plano pronto</h2>
      <p className="muted">
        Escolha quantos dias por semana você treina. Depois você pode editar, trocar ou excluir
        qualquer exercício. Seus treinos atuais continuam.
      </p>
      <fieldset className="plan-days">
        <legend>Quantos dias por semana você treina?</legend>
        {OPTIONS.map((option) => (
          <label key={option.days}>
            <input
              type="radio"
              name="plan-days"
              checked={days === option.days}
              onChange={() => {
                setDays(option.days);
              }}
            />
            {`${String(option.days)} dias (${option.split})`}
          </label>
        ))}
      </fieldset>

      <div className="plan-preview">
        {preview.map((workout) => (
          <article key={workout.id} className="card">
            <h3>{workout.name}</h3>
            <ul>
              {workout.exercises.map((item) => (
                <li key={item.exerciseId}>
                  {exerciseName(item.exerciseId)} — {item.plannedSets}×{item.targetReps}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <div className="actions">
        <button type="button" onClick={create}>
          Criar plano
        </button>
        <button type="button" className="secondary" onClick={onDone}>
          Cancelar
        </button>
      </div>
    </section>
  );
}
