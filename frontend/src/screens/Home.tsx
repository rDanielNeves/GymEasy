import { CoachCard } from "./CoachCard.js";
import { WeeklyGoalCard } from "./WeeklyGoalCard.js";
import { useStore } from "../state/store.js";
import { daysBefore, nextSuggestedWorkout, runsSince, volumeByGroup } from "../state/selectors.js";
import { HowTo } from "./HowTo.js";

const DAY_MS = 86_400_000;
const numberFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

interface HomeProps {
  readonly onStart: (workoutId: string) => void;
  readonly onPlan?: () => void;
  /** Conta logada; a meta da semana é guardada por pessoa. */
  readonly userId?: string | null;
}

/** Painel inicial: resumo dos últimos 7 dias e atalho para o próximo treino. */
export function Home({ onStart, onPlan, userId = null }: HomeProps) {
  const { state, now } = useStore();
  const current = now();
  const weekRuns = runsSince(state.runs, daysBefore(current, 7));
  const volumes = volumeByGroup(state, weekRuns);
  const next = nextSuggestedWorkout(state);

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
          "Veja o resumo da semana: sessões e volume por grupo muscular.",
          "Confira o próximo treino sugerido.",
          "Toque em Iniciar treino para começar a sessão.",
        ]}
      />

      <div className="summary-grid">
        <WeeklyGoalCard userId={userId} />
        <CoachCard userId={userId} />
        <article className="card">
          <h3>Sessões na semana</h3>
          <p className="big" aria-label={`${String(weekRuns.length)} sessões nos últimos 7 dias`}>
            {String(weekRuns.length)}
          </p>
          <p className="hint">Últimos 7 dias</p>
        </article>

        <article className="card">
          <h3>Volume por grupo</h3>
          {volumes.length === 0 ? (
            <p className="muted">Sem séries registradas nesta semana.</p>
          ) : (
            <ul className="list volume-list">
              {volumes.map((item) => (
                <li key={item.group}>
                  <span>{item.group}</span>
                  <strong>{numberFormat.format(item.volumeKg)} kg·rep</strong>
                </li>
              ))}
            </ul>
          )}
          <p className="hint">Soma de repetições × carga das séries concluídas.</p>
        </article>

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
