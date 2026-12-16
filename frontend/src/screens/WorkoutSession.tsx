import { useState } from "react";
import { formatLoad, validateLoadKg, validateReps } from "@gymeasy/shared";
import { findExercise, suggestionFor } from "../state/selectors.js";
import { useStore } from "../state/store.js";
import type { RunExercise, Workout, WorkoutExercise, WorkoutRun } from "../state/types.js";
import { HowTo } from "./HowTo.js";
import { RestTimer } from "./RestTimer.js";
import { SuggestionPanel } from "./SuggestionPanel.js";
import { SwapExercise } from "./SwapExercise.js";

interface DraftSet {
  readonly reps: string;
  readonly load: string;
  readonly done: boolean;
}

type Draft = Readonly<Record<string, readonly DraftSet[]>>;

interface WorkoutSessionProps {
  readonly workoutId: string;
  readonly onExit: () => void;
}

export function WorkoutSession({ workoutId, onExit }: WorkoutSessionProps) {
  const { state } = useStore();
  const workout = state.workouts.find((item) => item.id === workoutId);

  if (!workout) {
    return (
      <section>
        <p>Treino não encontrado.</p>
        <button type="button" onClick={onExit}>
          Voltar
        </button>
      </section>
    );
  }

  return <SessionBody key={workout.id} workout={workout} onExit={onExit} />;
}

interface SessionBodyProps {
  readonly workout: Workout;
  readonly onExit: () => void;
}

function draftRows(item: WorkoutExercise, load = String(item.targetLoadKg)): DraftSet[] {
  return Array.from({ length: item.plannedSets }, () => ({
    reps: String(item.targetReps),
    load,
    done: false,
  }));
}

function SessionBody({ workout, onExit }: SessionBodyProps) {
  const { state, dispatch, now } = useStore();
  const workoutId = workout.id;

  const [startedAt] = useState(() => now().toISOString());
  // Exercícios desta sessão: "Trocar só hoje" muda esta lista, não o treino.
  const [items, setItems] = useState<readonly WorkoutExercise[]>(workout.exercises);
  const [draft, setDraft] = useState<Draft>(() =>
    Object.fromEntries(workout.exercises.map((item) => [item.exerciseId, draftRows(item)])),
  );
  const [errors, setErrors] = useState<readonly string[]>([]);

  function swapToday(fromId: string, toId: string) {
    const current = items.find((item) => item.exerciseId === fromId);
    if (!current) return;
    // Voltar a um exercício do treino recupera a meta dele; outro exercício
    // começa sem carga, para a pessoa informar a que vai usar.
    const original = workout.exercises.find((item) => item.exerciseId === toId);
    const replacement: WorkoutExercise = original ?? {
      ...current,
      exerciseId: toId,
      targetLoadKg: 0,
    };
    const newRows = draftRows(replacement, original ? undefined : "");
    // Séries já concluídas ficam na sessão: o exercício novo entra logo depois.
    const keepDone = (draft[fromId] ?? []).some((row) => row.done);
    setItems((previous) =>
      previous.flatMap((item) => {
        if (item.exerciseId !== fromId) return [item];
        return keepDone ? [item, replacement] : [replacement];
      }),
    );
    setDraft((previous) => {
      const next = keepDone
        ? { ...previous, [fromId]: (previous[fromId] ?? []).filter((row) => row.done) }
        : Object.fromEntries(Object.entries(previous).filter(([id]) => id !== fromId));
      return { ...next, [toId]: newRows };
    });
  }

  function updateRow(exerciseId: string, index: number, patch: Partial<DraftSet>) {
    setDraft((previous) => {
      const rows = previous[exerciseId] ?? [];
      return {
        ...previous,
        [exerciseId]: rows.map((row, rowIndex) =>
          rowIndex === index ? { ...row, ...patch } : row,
        ),
      };
    });
  }

  function applyDecidedLoad(exerciseId: string, loadKg: number) {
    setDraft((previous) => {
      const rows = previous[exerciseId] ?? [];
      return {
        ...previous,
        [exerciseId]: rows.map((row) => (row.done ? row : { ...row, load: String(loadKg) })),
      };
    });
  }

  function handleAccept(exerciseId: string, loadKg: number) {
    dispatch({ type: "decideLoad", workoutId, exerciseId, loadKg, at: now().toISOString() });
    applyDecidedLoad(exerciseId, loadKg);
  }

  function handleRefuse(exerciseId: string) {
    dispatch({ type: "refuseSuggestion", workoutId, exerciseId, at: now().toISOString() });
  }

  function handleFinish() {
    const problems: string[] = [];
    for (const item of items) {
      const name = findExercise(state, item.exerciseId)?.name ?? item.exerciseId;
      (draft[item.exerciseId] ?? []).forEach((row, index) => {
        if (!row.done) return;
        const repsMessage = validateReps(row.reps.trim() === "" ? Number.NaN : Number(row.reps));
        const loadMessage = validateLoadKg(row.load.trim() === "" ? Number.NaN : Number(row.load));
        if (repsMessage) problems.push(`${name}, série ${String(index + 1)}: ${repsMessage}`);
        if (loadMessage) problems.push(`${name}, série ${String(index + 1)}: ${loadMessage}`);
      });
    }
    if (problems.length > 0) {
      setErrors(problems);
      return;
    }

    const exercises: RunExercise[] = items.map((item) => ({
      exerciseId: item.exerciseId,
      plannedSets: item.plannedSets,
      targetReps: item.targetReps,
      targetLoadKg: item.targetLoadKg,
      sets: (draft[item.exerciseId] ?? []).flatMap((row, index) =>
        row.done
          ? [{ setNumber: index + 1, reps: Number(row.reps), loadKg: Number(row.load) }]
          : [],
      ),
    }));

    const run: WorkoutRun = {
      id: crypto.randomUUID(),
      workoutId,
      workoutName: workout.name,
      startedAt,
      exercises,
    };
    dispatch({ type: "finishRun", run });
    onExit();
  }

  return (
    <section className="session">
      <h2>{workout.name}</h2>
      <HowTo
        steps={[
          "Confira a sugestão de carga, se houver, e aceite, ajuste ou recuse.",
          "Para cada série, informe repetições e carga e marque como concluída.",
          "Use o timer de descanso entre as séries.",
          "Toque em Finalizar sessão para salvar no histórico.",
        ]}
      />
      <RestTimer />

      {errors.length > 0 ? (
        <div role="alert" className="error">
          <p>Corrija antes de finalizar:</p>
          <ul>
            {errors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {items.map((item) => {
        const exercise = findExercise(state, item.exerciseId);
        const name = exercise?.name ?? item.exerciseId;
        // Exercício trocado só hoje não está no treino: sem sugestão de carga para ele.
        const inWorkout = workout.exercises.some((other) => other.exerciseId === item.exerciseId);
        const suggestion = inWorkout ? suggestionFor(state, workoutId, item.exerciseId) : null;
        const rows = draft[item.exerciseId] ?? [];
        const repsHintId = `reps-hint-${item.exerciseId}`;
        const loadHintId = `load-hint-${item.exerciseId}`;
        return (
          <fieldset key={item.exerciseId} className="exercise">
            <legend>{name}</legend>
            <p className="muted">
              Meta: {String(item.targetReps)} repetições com {formatLoad(item.targetLoadKg, "kg")}
            </p>
            <SwapExercise
              exerciseId={item.exerciseId}
              exclude={items.map((other) => other.exerciseId)}
              label="Trocar só hoje"
              onPick={(exerciseId) => {
                swapToday(item.exerciseId, exerciseId);
              }}
            />
            <SuggestionPanel
              exerciseName={name}
              suggestion={suggestion}
              onAccept={(loadKg) => {
                handleAccept(item.exerciseId, loadKg);
              }}
              onAdjust={(loadKg) => {
                handleAccept(item.exerciseId, loadKg);
              }}
              onRefuse={() => {
                handleRefuse(item.exerciseId);
              }}
            />
            <p id={repsHintId} className="hint">
              Repetições feitas em cada série.
            </p>
            <p id={loadHintId} className="hint">
              Carga em kg. Para halteres, informe o valor de cada um.
            </p>
            {rows.length > 0 ? (
              <div className="set-head" aria-hidden="true">
                <span>Série</span>
                <span>Reps</span>
                <span>kg</span>
                <span>Feita</span>
              </div>
            ) : null}
            {rows.map((row, index) => {
              const setNumber = String(index + 1);
              return (
                <div className="set-row" key={setNumber}>
                  <span className="set-number">
                    <span className="sr-only">Série </span>
                    {setNumber}
                  </span>
                  <label>
                    <span className="sr-only">
                      Repetições da série {setNumber} de {name}
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      aria-describedby={repsHintId}
                      value={row.reps}
                      onChange={(event) => {
                        updateRow(item.exerciseId, index, { reps: event.target.value });
                      }}
                    />
                  </label>
                  <label>
                    <span className="sr-only">
                      Carga da série {setNumber} de {name} (kg)
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      aria-describedby={loadHintId}
                      value={row.load}
                      onChange={(event) => {
                        updateRow(item.exerciseId, index, { load: event.target.value });
                      }}
                    />
                  </label>
                  <label className="done">
                    <input
                      type="checkbox"
                      checked={row.done}
                      onChange={(event) => {
                        updateRow(item.exerciseId, index, { done: event.target.checked });
                      }}
                    />
                    <span className="sr-only">
                      Concluída: série {setNumber} de {name}
                    </span>
                  </label>
                </div>
              );
            })}
          </fieldset>
        );
      })}

      <div className="actions">
        <button type="button" onClick={handleFinish}>
          Finalizar sessão
        </button>
        <button type="button" className="secondary" onClick={onExit}>
          Voltar sem finalizar
        </button>
      </div>
    </section>
  );
}
