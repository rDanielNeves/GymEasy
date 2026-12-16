import { useState, type ReactNode } from "react";
import { History } from "./screens/History.js";
import { Home } from "./screens/Home.js";
import { Measurements } from "./screens/Measurements.js";
import { PlanBuilder } from "./screens/PlanBuilder.js";
import { Onboarding } from "./screens/Onboarding.js";
import { WorkoutEditor } from "./screens/WorkoutEditor.js";
import { WorkoutList } from "./screens/WorkoutList.js";
import { WorkoutSession } from "./screens/WorkoutSession.js";
import { useStore } from "./state/store.js";
import { hasSeenOnboarding, markOnboardingSeen } from "./state/onboarding.js";

type View =
  | { readonly name: "home" }
  | { readonly name: "list" }
  | { readonly name: "editor"; readonly workoutId?: string }
  | { readonly name: "session"; readonly workoutId: string }
  | { readonly name: "measurements" }
  | { readonly name: "history" }
  | { readonly name: "account" }
  | { readonly name: "plan" };

const NAV_ITEMS: readonly { readonly view: View["name"]; readonly label: string }[] = [
  { view: "home", label: "Início" },
  { view: "list", label: "Treinos" },
  { view: "measurements", label: "Medidas" },
  { view: "history", label: "Histórico" },
];

interface AppProps {
  /** Nome de quem está logado; sem ele o cabeçalho não mostra a conta. */
  readonly userName?: string;
  readonly onLogout?: () => void;
  /** Aviso geral, como falha ao salvar. */
  readonly notice?: string | null;
  readonly onDismissNotice?: () => void;
  /** Situação do envio das alterações, como "1 alteração aguardando envio". */
  readonly syncStatus?: string | null;
  /** Conta logada; guarda a meta da semana por pessoa. */
  readonly userId?: string | null;
  /** Tela "Minha conta"; sem ela o cabeçalho não mostra o botão. */
  readonly account?: ReactNode;
}

export function App({
  userName,
  onLogout,
  notice,
  onDismissNotice,
  account,
  syncStatus,
  userId = null,
}: AppProps = {}) {
  const { state } = useStore();
  const [view, setView] = useState<View>({ name: "home" });
  const [onboarding, setOnboarding] = useState(() => !hasSeenOnboarding());

  if (onboarding) {
    return (
      <>
        <header className="app-header">
          <h1>GymEasy</h1>
        </header>
        <main>
          <Onboarding
            onFinish={() => {
              markOnboardingSeen();
              setOnboarding(false);
            }}
          />
        </main>
      </>
    );
  }

  function goTo(name: View["name"]) {
    setView({ name } as View);
  }

  let content;
  switch (view.name) {
    case "home":
      content = (
        <Home
          userId={userId}
          onStart={(workoutId) => {
            setView({ name: "session", workoutId });
          }}
          onPlan={() => {
            goTo("plan");
          }}
        />
      );
      break;
    case "list":
      content = (
        <WorkoutList
          onStart={(workoutId) => {
            setView({ name: "session", workoutId });
          }}
          onEdit={(workoutId) => {
            setView({ name: "editor", workoutId });
          }}
          onNew={() => {
            setView({ name: "editor" });
          }}
          onPlan={() => {
            goTo("plan");
          }}
        />
      );
      break;
    case "editor": {
      const workout = state.workouts.find((item) => item.id === view.workoutId);
      content = (
        <WorkoutEditor
          key={view.workoutId ?? "new"}
          workout={workout}
          onDone={() => {
            goTo("list");
          }}
        />
      );
      break;
    }
    case "session":
      content = (
        <WorkoutSession
          key={view.workoutId}
          workoutId={view.workoutId}
          onExit={() => {
            goTo("history");
          }}
        />
      );
      break;
    case "plan":
      content = (
        <PlanBuilder
          userId={userId}
          onDone={() => {
            goTo("list");
          }}
        />
      );
      break;
    case "measurements":
      content = <Measurements />;
      break;
    case "history":
      content = <History />;
      break;
    case "account":
      content = account;
      break;
  }

  const activeName = view.name === "editor" || view.name === "session" ? "list" : view.name;

  return (
    <>
      <header className="app-header">
        <h1>GymEasy</h1>
        {userName ? (
          <div className="account">
            <span className="muted">Olá, {userName}!</span>
            {account ? (
              <button
                type="button"
                className="secondary small"
                aria-current={view.name === "account" ? "page" : undefined}
                onClick={() => {
                  goTo("account");
                }}
              >
                Minha conta
              </button>
            ) : null}
            {onLogout ? (
              <button type="button" className="secondary small" onClick={onLogout}>
                Sair
              </button>
            ) : null}
          </div>
        ) : null}
        <nav aria-label="Principal">
          {NAV_ITEMS.map((item) => {
            const active = activeName === item.view;
            return (
              <button
                key={item.view}
                type="button"
                className={active ? "nav-button active" : "nav-button secondary"}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  goTo(item.view);
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>
      <main>
        {syncStatus ? (
          <p role="status" className="sync-status">
            {syncStatus}
          </p>
        ) : null}
        {notice ? (
          <div role="alert" className="error notice">
            <p>{notice}</p>
            {onDismissNotice ? (
              <button type="button" className="secondary small" onClick={onDismissNotice}>
                Entendi
              </button>
            ) : null}
          </div>
        ) : null}
        {content}
      </main>
    </>
  );
}
