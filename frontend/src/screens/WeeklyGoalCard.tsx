import { useState } from "react";
import { useStore } from "../state/store.js";
import { loadWeeklyGoal, saveWeeklyGoal, weeklyProgress } from "../state/weekly.js";

interface WeeklyGoalCardProps {
  readonly userId: string | null;
}

/** Meta de treinos da semana e sequência de semanas cumpridas. */
export function WeeklyGoalCard({ userId }: WeeklyGoalCardProps) {
  const { state, now } = useStore();
  const [goal, setGoal] = useState(() => loadWeeklyGoal(userId, state.workouts.length));
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(goal));
  const { done, streak } = weeklyProgress(state.runs, goal, now());

  function save() {
    const value = Number(draft);
    if (!Number.isInteger(value) || value < 1 || value > 7) return;
    saveWeeklyGoal(userId, value);
    setGoal(value);
    setEditing(false);
  }

  return (
    <article className="card weekly-goal">
      <h3>Meta da semana</h3>
      <p className="big">{`${String(done)} de ${String(goal)} treinos`}</p>
      <progress value={Math.min(done, goal)} max={goal} aria-label="Progresso da meta da semana" />
      {done >= goal ? <p className="success">Meta cumprida! 💪</p> : null}
      <p className="hint">
        {streak === 0
          ? "Cumpra a meta desta semana para começar uma sequência."
          : `Sequência: ${String(streak)} semana${streak === 1 ? "" : "s"} cumprindo a meta`}
      </p>
      {editing ? (
        <div className="goal-edit">
          <label>
            Treinos por semana
            <input
              type="number"
              min={1}
              max={7}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
              }}
            />
          </label>
          <button type="button" className="small" onClick={save}>
            Salvar meta
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="secondary small"
          onClick={() => {
            setDraft(String(goal));
            setEditing(true);
          }}
        >
          Mudar meta
        </button>
      )}
    </article>
  );
}
