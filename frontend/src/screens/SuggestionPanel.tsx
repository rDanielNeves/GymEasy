import { useId, useState, type SyntheticEvent } from "react";
import { formatLoad, validateLoadKg, type ProgressionSuggestion } from "@gymeasy/shared";

interface SuggestionPanelProps {
  readonly exerciseName: string;
  readonly suggestion: ProgressionSuggestion | null;
  readonly onAccept: (loadKg: number) => void;
  readonly onAdjust: (loadKg: number) => void;
  readonly onRefuse: () => void;
}

export function SuggestionPanel({
  exerciseName,
  suggestion,
  onAccept,
  onAdjust,
  onRefuse,
}: SuggestionPanelProps) {
  const [adjusting, setAdjusting] = useState(false);
  const [adjustValue, setAdjustValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();

  if (!suggestion) return null;

  if (suggestion.kind === "maintain") {
    return (
      <section className="suggestion" aria-label={`Sugestão de carga: ${exerciseName}`}>
        <p>{suggestion.reason}.</p>
      </section>
    );
  }

  if (suggestion.kind === "none") {
    return (
      <section className="suggestion" aria-label={`Sugestão de carga: ${exerciseName}`}>
        <p className="muted">Sem sugestão de carga: {suggestion.reason}.</p>
      </section>
    );
  }

  const suggestedText = formatLoad(suggestion.suggestedLoadKg, "kg");

  function handleAdjust(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = adjustValue.trim() === "" ? Number.NaN : Number(adjustValue);
    const message = validateLoadKg(value);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setAdjusting(false);
    setAdjustValue("");
    onAdjust(value);
  }

  return (
    <section className="suggestion" aria-label={`Sugestão de carga: ${exerciseName}`}>
      <p>
        Sugestão: subir para <strong>{suggestedText}</strong>. {suggestion.reason}.
      </p>
      <div className="actions">
        <button
          type="button"
          onClick={() => {
            onAccept(suggestion.suggestedLoadKg);
          }}
        >
          Aceitar sugestão
        </button>
        <button
          type="button"
          onClick={() => {
            setAdjusting(true);
          }}
        >
          Ajustar carga
        </button>
        <button type="button" onClick={onRefuse}>
          Recusar sugestão
        </button>
      </div>
      {adjusting ? (
        <form onSubmit={handleAdjust} className="adjust-form">
          <label htmlFor={inputId}>Nova carga (kg)</label>
          <input
            id={inputId}
            type="number"
            inputMode="decimal"
            step="0.5"
            value={adjustValue}
            onChange={(event) => {
              setAdjustValue(event.target.value);
            }}
          />
          <button type="submit">Confirmar ajuste</button>
          {error ? (
            <p role="alert" className="error">
              {error}
            </p>
          ) : null}
        </form>
      ) : null}
    </section>
  );
}
