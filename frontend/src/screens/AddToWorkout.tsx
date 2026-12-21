import { useId, useState, type SyntheticEvent } from "react";
import { exercisesForMuscle, type Exercise, type MuscleId, type Workout } from "@gymeasy/shared";
import { suggestedExercise, suggestedWorkout } from "../state/suggest.js";
import { useStore } from "../state/store.js";

interface AddToWorkoutProps {
  readonly muscle: MuscleId;
  /** Adiciona e devolve a mensagem para a pessoa. */
  readonly onAdd: (exercise: Exercise, workout: Workout) => string;
}

/** Botão "Adicionar ao treino" do músculo tocado, com a escolha de exercício e treino. */
export function AddToWorkout({ muscle, onAdd }: AddToWorkoutProps) {
  const id = useId();
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  const [exerciseId, setExerciseId] = useState("");
  const [workoutId, setWorkoutId] = useState("");
  const [message, setMessage] = useState("");

  const options = exercisesForMuscle(muscle).primary;
  if (options.length === 0 || state.workouts.length === 0) return null;

  function handleOpen() {
    const exercise = suggestedExercise(muscle, state.workouts);
    if (!exercise) return;
    setExerciseId(exercise.id);
    setWorkoutId(suggestedWorkout(exercise, state.workouts, state.exercises)?.id ?? "");
    setOpen(true);
  }

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    const exercise = options.find((item) => item.id === exerciseId);
    const workout = state.workouts.find((item) => item.id === workoutId);
    if (exercise && workout) setMessage(onAdd(exercise, workout));
  }

  if (!open) {
    return (
      <button type="button" className="secondary small" onClick={handleOpen}>
        Adicionar ao treino
      </button>
    );
  }

  return (
    <form className="add-to-workout" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor={`${id}-exercise`}>Exercício</label>
        <select
          id={`${id}-exercise`}
          value={exerciseId}
          onChange={(event) => {
            setExerciseId(event.target.value);
          }}
        >
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${id}-workout`}>Treino</label>
        <select
          id={`${id}-workout`}
          value={workoutId}
          onChange={(event) => {
            setWorkoutId(event.target.value);
          }}
        >
          {state.workouts.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </div>
      <button type="submit">Adicionar</button>
      <p className="hint" aria-live="polite">
        {message}
      </p>
    </form>
  );
}
