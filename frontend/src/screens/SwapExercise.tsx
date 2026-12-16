import { alternativesFor } from "@gymeasy/shared";
import { useState } from "react";

interface SwapExerciseProps {
  readonly exerciseId: string;
  /** Exercícios que já estão no treino: não aparecem como alternativa. */
  readonly exclude: readonly string[];
  readonly label: string;
  readonly onPick: (exerciseId: string) => void;
}

/** Botão que mostra outros exercícios do mesmo músculo para trocar. */
export function SwapExercise({ exerciseId, exclude, label, onPick }: SwapExerciseProps) {
  const [open, setOpen] = useState(false);
  const alternatives = alternativesFor(exerciseId, exclude);

  if (!open) {
    return (
      <button
        type="button"
        className="secondary small"
        aria-expanded={false}
        onClick={() => {
          setOpen(true);
        }}
      >
        {label}
      </button>
    );
  }

  return (
    <div className="swap">
      {alternatives.length === 0 ? (
        <p className="muted">Sem outras opções para este músculo no catálogo.</p>
      ) : (
        <ul className="swap-list">
          {alternatives.map((exercise) => (
            <li key={exercise.id}>
              <button
                type="button"
                className="secondary small"
                onClick={() => {
                  setOpen(false);
                  onPick(exercise.id);
                }}
              >
                {`Usar ${exercise.name}`}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="small"
        onClick={() => {
          setOpen(false);
        }}
      >
        Fechar
      </button>
    </div>
  );
}
