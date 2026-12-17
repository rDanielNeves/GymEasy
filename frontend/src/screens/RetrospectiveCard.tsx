import { useId } from "react";
import type { GroupReview, MonthReview } from "../state/retrospective.js";

interface RetrospectiveCardProps {
  readonly review: MonthReview;
  /** Sem ela (no Histórico), não há botão de dispensar. */
  readonly onDismiss?: () => void;
}

function withPercent(review: MonthReview, groups: readonly string[]): string {
  return groups
    .map((group) => {
      const item: GroupReview | undefined = review.groups.find((entry) => entry.group === group);
      return `${group} (${String(item?.percent ?? 0)}%)`;
    })
    .join(", ");
}

/** Resumo de um mês: frequência, grupos mais e menos treinados frente ao plano e uma dica. */
export function RetrospectiveCard({ review, onDismiss }: RetrospectiveCardProps) {
  const headingId = useId();
  return (
    <article className="card retrospective" aria-labelledby={headingId}>
      <h3 id={headingId}>Seu mês de {review.label}</h3>
      <p className="big">{`${String(review.sessions)} de ${String(review.expectedSessions)} treinos`}</p>
      {review.top.length > 0 ? <p>Mais treinados: {withPercent(review, review.top)}</p> : null}
      {review.bottom.length > 0 ? (
        <p>Menos treinados: {withPercent(review, review.bottom)}</p>
      ) : null}
      <p className="warning">{review.tip}</p>
      {onDismiss ? (
        <button type="button" className="secondary small" onClick={onDismiss}>
          Dispensar
        </button>
      ) : null}
    </article>
  );
}
