import { useState } from "react";
import {
  clearSessionDraft,
  countDoneSets,
  describeStart,
  latestSessionDraft,
} from "../state/session-draft.js";
import { useStore } from "../state/store.js";
import { ConfirmDelete } from "./ConfirmDelete.js";

interface OpenSessionBannerProps {
  readonly userId: string | null;
  readonly onResume: (workoutId: string) => void;
}

/** Avisa que há um treino começado e não finalizado neste aparelho. */
export function OpenSessionBanner({ userId, onResume }: OpenSessionBannerProps) {
  const { state } = useStore();
  const [, setDeleted] = useState(0);
  const draft = latestSessionDraft(
    userId,
    state.workouts.map((item) => item.id),
  );
  const workout = state.workouts.find((item) => item.id === draft?.workoutId);
  if (!draft || !workout) return null;

  const done = countDoneSets(draft);
  return (
    <section className="card open-session" aria-labelledby="open-session-title">
      <h2 id="open-session-title">Treino em andamento</h2>
      <p>
        <strong>{workout.name}</strong>, começado em {describeStart(draft.startedAt)}:{" "}
        {`${String(done)} ${done === 1 ? "série feita" : "séries feitas"}`}.
      </p>
      <div className="actions">
        <button
          type="button"
          onClick={() => {
            onResume(workout.id);
          }}
        >
          Continuar treino
        </button>
        <ConfirmDelete
          key={draft.runId}
          what="o treino em andamento"
          detail="As séries marcadas nele serão perdidas."
          onConfirm={() => {
            clearSessionDraft(userId, workout.id);
            setDeleted((count) => count + 1);
          }}
        />
      </div>
    </section>
  );
}
