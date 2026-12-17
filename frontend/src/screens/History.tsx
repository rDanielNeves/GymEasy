import { useId, useState } from "react";
import { pastReviews } from "../state/retrospective.js";
import { loadWeeklyGoal } from "../state/weekly.js";
import { RetrospectiveCard } from "./RetrospectiveCard.js";
import { formatLoad, type DisplayUnit } from "@gymeasy/shared";
import { ConfirmDelete } from "./ConfirmDelete.js";
import { HowTo } from "./HowTo.js";
import { filterRuns, findExercise } from "../state/selectors.js";
import { useStore } from "../state/store.js";
import type { WorkoutRun } from "../state/types.js";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function runLabel(run: WorkoutRun): string {
  return `a sessão ${run.workoutName} de ${formatDate(run.startedAt)}`;
}

type PeriodValue = "7" | "30" | "all";

const PERIOD_DAYS: Readonly<Record<PeriodValue, number | null>> = {
  "7": 7,
  "30": 30,
  all: null,
};

interface HistoryProps {
  /** Conta logada; a meta da semana (usada nas retrospectivas) é guardada por pessoa. */
  readonly userId?: string | null;
}

export function History({ userId = null }: HistoryProps = {}) {
  const { state, dispatch, now } = useStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [unit, setUnit] = useState<DisplayUnit>("kg");
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<PeriodValue>("all");
  const idPrefix = useId();

  const runs = filterRuns(state, { query, days: PERIOD_DAYS[period] }, now()).sort((a, b) =>
    b.startedAt.localeCompare(a.startedAt),
  );
  const selected = state.runs.find((run) => run.id === selectedId);
  const reviews = pastReviews(
    state.runs,
    state.workouts,
    state.exercises,
    loadWeeklyGoal(userId, state.workouts.length),
    now(),
  );

  if (selected) {
    return (
      <section>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setSelectedId(null);
          }}
        >
          Voltar ao histórico
        </button>
        <h2>
          {selected.workoutName} em {formatDate(selected.startedAt)}
        </h2>
        <div className="actions">
          <ConfirmDelete
            what={runLabel(selected)}
            onConfirm={() => {
              dispatch({ type: "deleteRun", runId: selected.id });
              setSelectedId(null);
            }}
          />
        </div>

        <div className="field">
          <label htmlFor={`${idPrefix}-unit`}>Unidade de exibição</label>
          <select
            id={`${idPrefix}-unit`}
            value={unit}
            onChange={(event) => {
              setUnit(event.target.value === "lb" ? "lb" : "kg");
            }}
          >
            <option value="kg">kg</option>
            <option value="lb">lb</option>
          </select>
        </div>

        {selected.exercises.map((item) => {
          const name = findExercise(state, item.exerciseId)?.name ?? item.exerciseId;
          return (
            <section key={item.exerciseId} className="exercise">
              <h3>{name}</h3>
              <p className="muted">
                Meta: {String(item.targetReps)} repetições com {formatLoad(item.targetLoadKg, unit)}
              </p>
              {item.sets.length === 0 ? (
                <p>Nenhuma série registrada.</p>
              ) : (
                <table>
                  <caption>Séries de {name}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Série</th>
                      <th scope="col">Repetições</th>
                      <th scope="col">Carga</th>
                    </tr>
                  </thead>
                  <tbody>
                    {item.sets.map((set) => (
                      <tr key={set.setNumber}>
                        <td>{String(set.setNumber)}</td>
                        <td>{String(set.reps)}</td>
                        <td>{formatLoad(set.loadKg, unit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          );
        })}
      </section>
    );
  }

  return (
    <section>
      <h2>Histórico</h2>
      <HowTo
        steps={[
          "Use Buscar por exercício para achar sessões de um exercício.",
          "Escolha o período que quer ver.",
          "Toque em Ver detalhes para ver as séries de cada sessão.",
        ]}
      />

      <div className="filters">
        <div className="field">
          <label htmlFor={`${idPrefix}-query`}>Buscar por exercício</label>
          <input
            id={`${idPrefix}-query`}
            type="search"
            value={query}
            aria-describedby={`${idPrefix}-query-hint`}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
          <p id={`${idPrefix}-query-hint`} className="hint">
            Digite parte do nome do exercício, como “supino”.
          </p>
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-period`}>Período</label>
          <select
            id={`${idPrefix}-period`}
            value={period}
            onChange={(event) => {
              setPeriod(
                event.target.value === "7" || event.target.value === "30"
                  ? event.target.value
                  : "all",
              );
            }}
          >
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="all">Todo o período</option>
          </select>
        </div>
      </div>

      {runs.length === 0 ? <p>Nenhuma sessão encontrada para este filtro.</p> : null}
      <ul className="list">
        {runs.map((run) => (
          <li key={run.id} className="card">
            <strong>{run.workoutName}</strong>
            <span className="muted">{formatDate(run.startedAt)}</span>
            <div className="actions">
              <button
                type="button"
                aria-label={`Ver detalhes: ${run.workoutName} em ${formatDate(run.startedAt)}`}
                onClick={() => {
                  setSelectedId(run.id);
                }}
              >
                Ver detalhes
              </button>
              <ConfirmDelete
                what={runLabel(run)}
                onConfirm={() => {
                  dispatch({ type: "deleteRun", runId: run.id });
                }}
              />
            </div>
          </li>
        ))}
      </ul>
      {reviews.length > 0 ? (
        <section aria-labelledby={`${idPrefix}-retro`}>
          <h3 id={`${idPrefix}-retro`}>Retrospectivas</h3>
          {reviews.map((review) => (
            <RetrospectiveCard key={review.key} review={review} />
          ))}
        </section>
      ) : null}
    </section>
  );
}
