import { useState, type ReactNode } from "react";
import { History } from "./screens/History.js";
import { Home } from "./screens/Home.js";
import { Measurements } from "./screens/Measurements.js";
import { PlanBuilder } from "./screens/PlanBuilder.js";
import { Onboarding } from "./screens/Onboarding.js";
import { OpenSessionBanner } from "./screens/OpenSessionBanner.js";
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

/** Traços dos ícones do menu (24×24, só contorno). */
const NAV_ICON_PATHS: Partial<Record<View["name"], string>> = {
  home: "M4 11 12 4l8 7M6 9.5V20h4.5v-5.5h3V20H18V9.5",
  list: "M2.5 9.5v5M5.5 7v10M18.5 7v10M21.5 9.5v5M5.5 12h13",
  measurements: "M3 16.5 16.5 3l4.5 4.5L7.5 21ZM7.5 12l2 2M10.5 9l2 2M13.5 6l2 2",
  history: "M12 7v5l3.5 2M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4",
};

function NavIcon({ view }: { readonly view: View["name"] }) {
  return (
    <svg
      className="nav-icon"
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={NAV_ICON_PATHS[view]} />
    </svg>
  );
}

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
          onEditPlan={() => {
            goTo("list");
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
          userId={userId}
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
      content = <History userId={userId} />;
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
        {view.name === "session" ? null : (
          <OpenSessionBanner
            userId={userId}
            onResume={(workoutId) => {
              setView({ name: "session", workoutId });
            }}
          />
        )}
        {content}
      </main>
      <nav aria-label="Principal" className="tabbar">
        {NAV_ITEMS.map((item) => {
          const active = activeName === item.view;
          return (
            <button
              key={item.view}
              type="button"
              className={active ? "nav-button active" : "nav-button"}
              aria-current={active ? "page" : undefined}
              onClick={() => {
                goTo(item.view);
              }}
            >
              <NavIcon view={item.view} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
