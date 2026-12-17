import { useId, useState } from "react";
import {
  bySets,
  idealWeek,
  LEVEL_LABEL,
  realWeek,
  summaryLine,
  type GroupStatus,
} from "../state/bodymap.js";
import { useStore } from "../state/store.js";
import { BodyFigure } from "./BodyFigure.js";

interface BodyMapCardProps {
  readonly weeklyGoal: number;
  readonly onEditPlan?: () => void;
}

type Mode = "real" | "ideal";

function line(status: GroupStatus): string {
  return `${status.group} · ${String(status.sets)} séries · ${String(status.percent)}% · ${LEVEL_LABEL[status.level]}`;
}

/** "Seu corpo na semana": séries por grupo, no real (feito) e no ideal (plano). */
export function BodyMapCard({ weeklyGoal, onEditPlan }: BodyMapCardProps) {
  const headingId = useId();
  const { state, now } = useStore();
  const real = realWeek(state.runs, state.exercises, now());
  const ideal = idealWeek(state.workouts, state.exercises, weeklyGoal);
  const [mode, setMode] = useState<Mode>(() =>
    real.some((item) => item.sets > 0) ? "real" : "ideal",
  );
  const [selected, setSelected] = useState<string | null>(null);

  const statuses = mode === "real" ? real : ideal;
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
        Faixa boa: 10 a 20 séries por grupo.
      </p>

      {noPlan ? (
        <p className="muted">Monte um treino para ver o ideal.</p>
      ) : (
        <>
          <BodyFigure statuses={statuses} selected={selected} onSelect={setSelected} />
          <ul className="body-map-list">
            {bySets(statuses).map((status) => (
              <li
                key={status.group}
                className={`level-${status.level}${selected === status.group ? " selected" : ""}`}
              >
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
