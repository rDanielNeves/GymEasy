import { useState } from "react";
import { coachNotes, dismissNote, loadDismissals, visibleNotes } from "../state/coach.js";
import { useStore } from "../state/store.js";

interface CoachCardProps {
  readonly userId: string | null;
}

/** Até 3 observações do coach de regras, com opção de dispensar. */
export function CoachCard({ userId }: CoachCardProps) {
  const { state, now } = useStore();
  const [dismissals, setDismissals] = useState(() => loadDismissals(userId));
  const current = now();
  const notes = visibleNotes(coachNotes(state.runs, state.workouts, current), dismissals, current);

  function dismiss(id: string, forever: boolean) {
    dismissNote(userId, id, forever, current);
    setDismissals(loadDismissals(userId));
  }

  return (
    <article className="card coach">
      <h3>Seu coach</h3>
      {notes.length === 0 ? (
        <p className="muted">
          {state.runs.length < 4
            ? "Registre mais treinos: com 4 sessões de um exercício o coach começa a comentar."
            : "Tudo em dia: nenhuma observação por enquanto."}
        </p>
      ) : (
        <ul className="coach-notes">
          {notes.map((note) => (
            <li key={note.id}>
              <p>{note.text}</p>
              <div className="coach-actions">
                <button
                  type="button"
                  className="secondary small"
                  onClick={() => {
                    dismiss(note.id, false);
                  }}
                >
                  Entendi
                </button>
                <button
                  type="button"
                  className="secondary small"
                  onClick={() => {
                    dismiss(note.id, true);
                  }}
                >
                  Não mostrar de novo
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
