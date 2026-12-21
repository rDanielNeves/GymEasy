import { useId, useState } from "react";
import {
  exercisesForMuscle,
  MUSCLES,
  type Exercise,
  type MuscleId,
  type Workout,
} from "@gymeasy/shared";
import {
  bySets,
  idealWeek,
  LEVEL_LABEL,
  realWeek,
  summaryLine,
  type GroupStatus,
} from "../state/bodymap.js";
import { idealMuscles, realMuscles, type MuscleStatus } from "../state/muscles.js";
import { muscleTip, withExercise } from "../state/suggest.js";
import { useStore } from "../state/store.js";
import { AddToWorkout } from "./AddToWorkout.js";
import { BodyFigure } from "./BodyFigure.js";

interface BodyMapCardProps {
  readonly weeklyGoal: number;
  readonly onEditPlan?: () => void;
}

type Mode = "real" | "ideal";

function line(status: GroupStatus): string {
  return `${status.group} · ${String(status.sets)} séries · ${String(status.percent)}% · ${LEVEL_LABEL[status.level]}`;
}

/** Até quantos exercícios o painel lista em cada linha. */
const MAX_EXERCISES = 5;

function names(list: readonly { name: string }[]): string {
  const shown = list
    .slice(0, MAX_EXERCISES)
    .map((item) => item.name)
    .join(", ");
  const rest = list.length - MAX_EXERCISES;
  return rest > 0 ? `${shown} e mais ${String(rest)}` : shown;
}

/** Painel educativo do músculo tocado: nome, função, séries do modo e exercícios. */
function MusclePanel({ status, mode }: { status: MuscleStatus | undefined; mode: Mode }) {
  const muscle = MUSCLES.find((item) => item.id === status?.muscle);
  if (!status || !muscle) {
    return (
      <div className="muscle-panel" role="status">
        <p className="muted">Toque num músculo</p>
      </div>
    );
  }
  const { primary, secondary } = exercisesForMuscle(muscle.id);
  return (
    <div className={`muscle-panel level-${status.level}`} role="status">
      <h4>{muscle.name}</h4>
      <p>{muscle.fn}</p>
      <p>
        {mode === "real" ? "Nesta semana" : "No plano"}: {String(status.sets)} séries ·{" "}
        {String(status.percent)}% · {LEVEL_LABEL[status.level]}
      </p>
      <p className="hint">
        Faixa deste músculo: {String(status.target)} a {String(status.max)} séries
      </p>
      {muscle.note ? <p className="hint">{muscle.note}</p> : null}
      {primary.length > 0 ? <p className="hint">Exercícios: {names(primary)}</p> : null}
      {secondary.length > 0 ? <p className="hint">Ajudam também: {names(secondary)}</p> : null}
    </div>
  );
}

/** "Seu corpo na semana": séries por grupo, no real (feito) e no ideal (plano). */
export function BodyMapCard({ weeklyGoal, onEditPlan }: BodyMapCardProps) {
  const headingId = useId();
  const { state, now, dispatch } = useStore();
  const real = realWeek(state.runs, state.exercises, now());
  const ideal = idealWeek(state.workouts, state.exercises, weeklyGoal);
  const [mode, setMode] = useState<Mode>(() =>
    real.some((item) => item.sets > 0) ? "real" : "ideal",
  );
  const [selected, setSelected] = useState<MuscleId | null>(null);

  const statuses = mode === "real" ? real : ideal;
  const planMuscles = idealMuscles(state.workouts, weeklyGoal);
  const muscles = mode === "real" ? realMuscles(state.runs, now()) : planMuscles;
  // A dica olha o plano nos dois modos: o que ela propõe é mudar o treino.
  const tip = muscleTip(planMuscles, state.workouts, state.exercises);
  const [tipMessage, setTipMessage] = useState("");

  function addExercise(exercise: Exercise, workout: Workout): string {
    const changed = withExercise(workout, exercise.id);
    if (!changed) return `${exercise.name} já está no ${workout.name}.`;
    dispatch({ type: "saveWorkout", workout: changed });
    return `Adicionado ao ${workout.name}: 3 séries de 10. Ajuste a carga quando for treinar.`;
  }

  const toggle = (id: MuscleId) => {
    setSelected((current) => (current === id ? null : id));
  };
  const noPlan = mode === "ideal" && state.workouts.length === 0;
  const planned = (group: string) => ideal.find((item) => item.group === group)?.sets ?? 0;

  return (
    <section className="card body-map" aria-labelledby={headingId}>
      <h3 id={headingId}>Seu corpo na semana</h3>
      <div className="mode-switch">
        {(["real", "ideal"] as const).map((option) => (
          <button
            key={option}
            type="button"
            className="secondary small"
            aria-pressed={mode === option}
            onClick={() => {
              setMode(option);
            }}
          >
            {option === "real" ? "Real" : "Ideal"}
          </button>
        ))}
      </div>
      <p className="hint">
        {mode === "real"
          ? "Séries feitas nesta semana, de segunda a domingo."
          : "O que o seu plano prevê numa semana, no ritmo da sua meta."}{" "}
        Faixa boa: 10 a 20 séries por grupo; cada músculo tem a sua.
      </p>

      {noPlan ? (
        <p className="muted">Monte um treino para ver o ideal.</p>
      ) : (
        <>
          <BodyFigure statuses={muscles} selected={selected} onSelect={toggle} />
          <MusclePanel status={muscles.find((item) => item.muscle === selected)} mode={mode} />
          {selected ? <AddToWorkout key={selected} muscle={selected} onAdd={addExercise} /> : null}
          {tip ? (
            <div className="muscle-tip">
              <p>{tip.text}</p>
              <button
                type="button"
                className="secondary small"
                onClick={() => {
                  setTipMessage(addExercise(tip.exercise, tip.workout));
                }}
              >
                Adicionar ao {tip.workout.name}
              </button>
            </div>
          ) : null}
          <p className="hint" aria-live="polite">
            {tipMessage}
          </p>
          <details className="muscle-list">
            <summary>Todos os músculos ({String(MUSCLES.length)})</summary>
            <div>
              {[...MUSCLES]
                .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
                .map((muscle) => (
                  <button
                    key={muscle.id}
                    type="button"
                    className="secondary small"
                    aria-pressed={selected === muscle.id}
                    onClick={() => {
                      toggle(muscle.id);
                    }}
                  >
                    {muscle.name}
                  </button>
                ))}
            </div>
          </details>
          <ul className="body-map-list">
            {bySets(statuses).map((status) => (
              <li key={status.group} className={`level-${status.level}`}>
                {line(status)}
                {mode === "real" ? ` · de ${String(planned(status.group))} planejadas` : ""}
              </li>
            ))}
          </ul>
          <p>{mode === "real" ? summaryLine(real, ideal) : summaryLine(ideal)}</p>
        </>
      )}

      {onEditPlan ? (
        <button type="button" onClick={onEditPlan}>
          Mude seu treino se precisar
        </button>
      ) : null}
    </section>
  );
}
