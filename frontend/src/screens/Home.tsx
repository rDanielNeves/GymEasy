import { useState } from "react";
import { BodyMapCard } from "./BodyMapCard.js";
import { RetrospectiveCard } from "./RetrospectiveCard.js";
import { CoachCard } from "./CoachCard.js";
import { WeeklyGoalCard } from "./WeeklyGoalCard.js";
import { useStore } from "../state/store.js";
import { daysBefore, nextSuggestedWorkout, runsSince } from "../state/selectors.js";
import { loadWeeklyGoal, saveWeeklyGoal } from "../state/weekly.js";
import { dismissRetro, loadRetroDismissed, reviewForHome } from "../state/retrospective.js";
import { HowTo } from "./HowTo.js";

const DAY_MS = 86_400_000;

interface HomeProps {
  readonly onStart: (workoutId: string) => void;
  readonly onPlan?: () => void;
  /** Leva à tela Treinos, para ajustar o plano. */
  readonly onEditPlan?: () => void;
  /** Conta logada; a meta da semana é guardada por pessoa. */
  readonly userId?: string | null;
}

/** Painel inicial: resumo dos últimos 7 dias e atalho para o próximo treino. */
export function Home({ onStart, onPlan, onEditPlan, userId = null }: HomeProps) {
  const { state, now } = useStore();
  const [goal, setGoal] = useState(() => loadWeeklyGoal(userId, state.workouts.length));
  const [dismissed, setDismissed] = useState(() => loadRetroDismissed(userId));
  const current = now();
  const weekRuns = runsSince(state.runs, daysBefore(current, 7));
  const next = nextSuggestedWorkout(state);
  const review = reviewForHome(
    state.runs,
    state.workouts,
    state.exercises,
    goal,
    current,
    dismissed,
  );

  let lastRunText = "ainda não foi feito";
  if (next?.lastRunAt) {
    const days = Math.floor((current.getTime() - next.lastRunAt.getTime()) / DAY_MS);
    lastRunText = `última vez há ${String(Math.max(0, days))} dia(s)`;
  }

  return (
    <section>
      <h2>Início</h2>
      <HowTo
        steps={[
          "Veja o resumo da semana e, no boneco, quanto cada grupo muscular treinou.",
          "Confira o próximo treino sugerido.",
          "Toque em Iniciar treino para começar a sessão.",
        ]}
      />

      <div className="summary-grid">
        <WeeklyGoalCard
          goal={goal}
          onGoalChange={(value) => {
            saveWeeklyGoal(userId, value);
            setGoal(value);
          }}
        />
        <CoachCard userId={userId} />
        <article className="card">
          <h3>Sessões na semana</h3>
          <p className="big" aria-label={`${String(weekRuns.length)} sessões nos últimos 7 dias`}>
            {String(weekRuns.length)}
          </p>
          <p className="hint">Últimos 7 dias</p>
        </article>

        {review ? (
          <RetrospectiveCard
            review={review}
            onDismiss={() => {
              dismissRetro(userId, review.key);
              setDismissed(review.key);
            }}
          />
        ) : null}
        <BodyMapCard weeklyGoal={goal} onEditPlan={onEditPlan} />

        <article className="card next-workout">
          <h3>Próximo treino sugerido</h3>
          {next === null ? (
            <>
              <p className="muted">Cadastre um treino para ver a sugestão.</p>
              {onPlan ? (
                <button type="button" onClick={onPlan}>
                  Monte seu plano
                </button>
              ) : null}
            </>
          ) : (
            <>
              <p>
                <strong>{next.workout.name}</strong> ({next.workout.muscleGroup})
              </p>
              <p className="hint">Sugerido por ser o treino feito há mais tempo; {lastRunText}.</p>
              <button
                type="button"
                aria-label={`Iniciar treino sugerido: ${next.workout.name}`}
                onClick={() => {
                  onStart(next.workout.id);
                }}
              >
                Iniciar treino
              </button>
            </>
          )}
        </article>
      </div>
    </section>
  );
}
