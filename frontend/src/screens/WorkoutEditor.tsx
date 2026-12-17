import { useState } from "react";
import { MUSCLE_GROUPS, validateLoadKg, validateReps, validateSetCount } from "@gymeasy/shared";
import { useStore } from "../state/store.js";
import { findExercise } from "../state/selectors.js";
import type { Workout, WorkoutExercise } from "../state/types.js";
import { HowTo } from "./HowTo.js";
import { SwapExercise } from "./SwapExercise.js";
import { WorkloadSummary } from "./WorkloadSummary.js";

interface EditorRow {
  readonly exerciseId: string;
  readonly plannedSets: string;
  readonly targetReps: string;
  readonly targetLoadKg: string;
}

interface WorkoutEditorProps {
  /** Ausente quando o treino é novo. */
  readonly workout?: Workout;
  readonly onDone: () => void;
}

function toEditorRow(item: WorkoutExercise): EditorRow {
  return {
    exerciseId: item.exerciseId,
    plannedSets: String(item.plannedSets),
    targetReps: String(item.targetReps),
    targetLoadKg: String(item.targetLoadKg),
  };
}

/** Converte o texto digitado em número; campo vazio vira NaN para a validação de src/domain rejeitar. */
function parseField(text: string): number {
  return text.trim() === "" ? Number.NaN : Number(text);
}

export function WorkoutEditor({ workout, onDone }: WorkoutEditorProps) {
  const { state, dispatch } = useStore();
  const libraryGroups = [...new Set(state.exercises.map((exercise) => exercise.muscleGroup))];
  const firstExerciseId = state.exercises[0]?.id ?? "";

  const [name, setName] = useState(workout?.name ?? "");
  const [muscleGroup, setMuscleGroup] = useState(workout?.muscleGroup ?? libraryGroups[0] ?? "");
  const [rows, setRows] = useState<readonly EditorRow[]>(() =>
    (workout?.exercises ?? []).map(toEditorRow),
  );
  const [errors, setErrors] = useState<readonly string[]>([]);

  function updateRow(index: number, patch: Partial<EditorRow>) {
    setRows((previous) =>
      previous.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)),
    );
  }

  function moveRow(index: number, offset: -1 | 1) {
    setRows((previous) => {
      const target = index + offset;
      if (target < 0 || target >= previous.length) return previous;
      const next = [...previous];
      const current = next[index];
      const other = next[target];
      if (!current || !other) return previous;
      next[index] = other;
      next[target] = current;
      return next;
    });
  }

  function removeRow(index: number) {
    setRows((previous) => previous.filter((_, rowIndex) => rowIndex !== index));
  }

  function addRow() {
    setRows((previous) => [
      ...previous,
      { exerciseId: firstExerciseId, plannedSets: "3", targetReps: "10", targetLoadKg: "0" },
    ]);
  }

  /** O rascunho como treino, para o resumo de tamanho acompanhar a edição. */
  const draft: Workout = {
    id: workout?.id ?? "novo",
    name: name.trim(),
    muscleGroup,
    exercises: rows.map((row) => {
      const sets = parseField(row.plannedSets);
      return {
        exerciseId: row.exerciseId,
        plannedSets: Number.isFinite(sets) && sets > 0 ? sets : 0,
        targetReps: 0,
        targetLoadKg: 0,
      };
    }),
  };

  function handleSave() {
    const problems: string[] = [];
    if (name.trim() === "") problems.push("Informe o nome do treino.");

    rows.forEach((row, index) => {
      const exerciseName =
        findExercise(state, row.exerciseId)?.name ?? `Exercício ${String(index + 1)}`;
      const checks = [
        validateSetCount(parseField(row.plannedSets)),
        validateReps(parseField(row.targetReps)),
        validateLoadKg(parseField(row.targetLoadKg)),
      ];
      for (const message of checks) {
        if (message) problems.push(`${exerciseName}: ${message}`);
      }
    });

    if (problems.length > 0) {
      setErrors(problems);
      return;
    }

    const saved: Workout = {
      id: workout?.id ?? crypto.randomUUID(),
      name: name.trim(),
      muscleGroup,
      exercises: rows.map((row) => ({
        exerciseId: row.exerciseId,
        plannedSets: parseField(row.plannedSets),
        targetReps: parseField(row.targetReps),
        targetLoadKg: parseField(row.targetLoadKg),
      })),
    };
    dispatch({ type: "saveWorkout", workout: saved });
    onDone();
  }

  return (
    <section className="editor">
      <h2>{workout ? "Editar treino" : "Novo treino"}</h2>
      <HowTo
        steps={[
          "Dê um nome ao treino e escolha o grupo muscular.",
          "Adicione exercícios, ajuste a ordem com Subir e Descer.",
          "Defina séries, meta de repetições e carga inicial de cada exercício.",
          "Toque em Salvar treino.",
        ]}
      />

      {errors.length > 0 ? (
        <div role="alert" className="error">
          <p>Corrija os campos abaixo:</p>
          <ul>
            {errors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="field">
        <label htmlFor="workout-name">Nome do treino</label>
        <input
          id="workout-name"
          type="text"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
      </div>

      <div className="field">
        <label htmlFor="workout-group">Grupo muscular</label>
        <select
          id="workout-group"
          value={muscleGroup}
          onChange={(event) => {
            setMuscleGroup(event.target.value);
          }}
        >
          {libraryGroups.map((group) => (
            <option key={group} value={group}>
              {group}
            </option>
          ))}
        </select>
      </div>

      {rows.map((row, index) => {
        const position = String(index + 1);
        const exerciseName = findExercise(state, row.exerciseId)?.name ?? "";
        const setsHintId = `sets-hint-${position}`;
        const repsHintId = `reps-hint-${position}`;
        const loadHintId = `load-hint-${position}`;
        return (
          <fieldset key={`${String(index)}-${row.exerciseId}`} className="exercise">
            <legend>Exercício {position}</legend>
            <div className="field">
              <label htmlFor={`exercise-${position}`}>Exercício {position}</label>
              <select
                id={`exercise-${position}`}
                value={row.exerciseId}
                onChange={(event) => {
                  updateRow(index, { exerciseId: event.target.value });
                }}
              >
                {MUSCLE_GROUPS.map((group) => (
                  <optgroup key={group} label={group}>
                    {state.exercises
                      .filter((exercise) => exercise.muscleGroup === group)
                      .map((exercise) => (
                        <option key={exercise.id} value={exercise.id}>
                          {exercise.name}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              <SwapExercise
                exerciseId={row.exerciseId}
                exclude={rows.map((other) => other.exerciseId)}
                label="Trocar"
                onPick={(exerciseId) => {
                  // Outro exercício, outra carga: a pessoa informa a nova.
                  updateRow(index, { exerciseId, targetLoadKg: "0" });
                }}
              />
            </div>
            <div className="field">
              <label htmlFor={`sets-${position}`}>Séries planejadas do exercício {position}</label>
              <input
                id={`sets-${position}`}
                type="number"
                inputMode="numeric"
                aria-describedby={setsHintId}
                value={row.plannedSets}
                onChange={(event) => {
                  updateRow(index, { plannedSets: event.target.value });
                }}
              />
              <p id={setsHintId} className="hint">
                Entre 1 e 20 séries.
              </p>
            </div>
            <div className="field">
              <label htmlFor={`reps-${position}`}>Meta de repetições do exercício {position}</label>
              <input
                id={`reps-${position}`}
                type="number"
                inputMode="numeric"
                aria-describedby={repsHintId}
                value={row.targetReps}
                onChange={(event) => {
                  updateRow(index, { targetReps: event.target.value });
                }}
              />
              <p id={repsHintId} className="hint">
                Entre 1 e 100 repetições por série.
              </p>
            </div>
            <div className="field">
              <label htmlFor={`load-${position}`}>Carga inicial do exercício {position} (kg)</label>
              <input
                id={`load-${position}`}
                type="number"
                inputMode="decimal"
                step="0.5"
                aria-describedby={loadHintId}
                value={row.targetLoadKg}
                onChange={(event) => {
                  updateRow(index, { targetLoadKg: event.target.value });
                }}
              />
              <p id={loadHintId} className="hint">
                Carga em kg, de 0 a 500. Para halteres, informe o valor de cada um.
              </p>
            </div>
            <div className="actions">
              <button
                type="button"
                className="secondary"
                aria-label={`Subir ${exerciseName}`}
                onClick={() => {
                  moveRow(index, -1);
                }}
              >
                Subir
              </button>
              <button
                type="button"
                className="secondary"
                aria-label={`Descer ${exerciseName}`}
                onClick={() => {
                  moveRow(index, 1);
                }}
              >
                Descer
              </button>
              <button
                type="button"
                className="secondary"
                aria-label={`Remover ${exerciseName}`}
                onClick={() => {
                  removeRow(index);
                }}
              >
                Remover
              </button>
            </div>
          </fieldset>
        );
      })}

      <WorkloadSummary workout={draft} />

      <div className="actions">
        <button
          type="button"
          className="secondary"
          onClick={addRow}
          disabled={state.exercises.length === 0}
        >
          Adicionar exercício
        </button>
        <button type="button" onClick={handleSave}>
          Salvar treino
        </button>
        <button type="button" className="secondary" onClick={onDone}>
          Cancelar
        </button>
      </div>
    </section>
  );
}
