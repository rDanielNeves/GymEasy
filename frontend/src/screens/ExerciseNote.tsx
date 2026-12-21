import { useId, useState, type SyntheticEvent } from "react";
import { NOTE_MAX_LENGTH } from "@gymeasy/shared";
import { useStore } from "../state/store.js";

interface ExerciseNoteProps {
  readonly exerciseId: string;
  readonly exerciseName: string;
}

/** Anotação da pessoa sobre o exercício ("banco no furo 3"), a mesma em todos os treinos. */
export function ExerciseNote({ exerciseId, exerciseName }: ExerciseNoteProps) {
  const id = useId();
  const { state, dispatch } = useStore();
  const [text, setText] = useState<string | null>(null);
  const saved = state.notes?.[exerciseId] ?? "";

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    const next = (text ?? "").trim();
    if (next !== saved) dispatch({ type: "saveNote", exerciseId, text: next });
    setText(null);
  }

  if (text === null) {
    return (
      <div className="exercise-note">
        {saved ? <p>{saved}</p> : null}
        <button
          type="button"
          className="secondary small"
          onClick={() => {
            setText(saved);
          }}
        >
          {saved ? "Mudar anotação" : "Anotar"}
        </button>
      </div>
    );
  }

  return (
    <form className="exercise-note" onSubmit={handleSubmit}>
      <label htmlFor={id}>Anotação de {exerciseName}</label>
      <textarea
        id={id}
        rows={2}
        maxLength={NOTE_MAX_LENGTH}
        value={text}
        placeholder="Ex.: banco no furo 3"
        onChange={(event) => {
          setText(event.target.value);
        }}
      />
      <div className="actions">
        <button type="submit" className="small">
          Salvar anotação
        </button>
        <button
          type="button"
          className="secondary small"
          onClick={() => {
            setText(null);
          }}
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
