import { useCallback, useEffect, useRef, useState } from "react";
import { EXERCISE_LIBRARY, type UserData, type UserProfile } from "@gymeasy/shared";
import { ApiError, type Api } from "./api.js";
import { App } from "./App.js";
import { AccountScreen } from "./screens/AccountScreen.js";
import { AuthScreen } from "./screens/AuthScreen.js";
import { StoreProvider, type Action } from "./state/store.js";
import { persistAction } from "./state/sync.js";

type Phase =
  | { readonly name: "loading" }
  | { readonly name: "signedOut" }
  | { readonly name: "offline"; readonly message: string }
  | {
      readonly name: "ready";
      readonly user: UserProfile;
      readonly data: UserData;
      readonly version: number;
    };

interface RootProps {
  readonly api: Api;
}

const SAVE_FAILED =
  "Não conseguimos salvar sua última alteração. Mostramos de novo o que está salvo na sua conta.";

type Ready = Extract<Phase, { name: "ready" }>;

async function openAccount(api: Api, user: UserProfile, version: number): Promise<Ready> {
  return { name: "ready", user, data: await api.loadData(), version };
}

/** Descobre se há sessão e, se houver, carrega os dados da conta. */
async function resumeSession(api: Api): Promise<Phase> {
  try {
    const user = await api.me();
    return user ? await openAccount(api, user, 0) : { name: "signedOut" };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return { name: "signedOut" };
    return { name: "offline", message: error instanceof Error ? error.message : "" };
  }
}

/** Decide entre a tela de acesso e o app, e liga o app ao servidor. */
export function Root({ api }: RootProps) {
  const [phase, setPhase] = useState<Phase>({ name: "loading" });
  const [saveError, setSaveError] = useState<string | null>(null);
  // Gravações vão em fila, na ordem das ações (ex.: o treino antes da sessão feita nele).
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    void resumeSession(api).then((next) => {
      if (active) setPhase(next);
    });
    return () => {
      active = false;
    };
  }, [api]);

  const version = phase.name === "ready" ? phase.version : 0;
  const enter = useCallback(
    async (user: UserProfile) => {
      setPhase(await openAccount(api, user, version + 1));
    },
    [api, version],
  );

  function retry() {
    setPhase({ name: "loading" });
    void resumeSession(api).then(setPhase);
  }

  const user = phase.name === "ready" ? phase.user : null;
  const handleAction = useCallback(
    (action: Action) => {
      queue.current = queue.current
        .then(() => persistAction(api, action))
        .catch(async () => {
          setSaveError(SAVE_FAILED);
          // Volta ao que está salvo, para a tela não mostrar algo que não foi gravado.
          if (user) await enter(user).catch(() => undefined);
        });
    },
    [api, enter, user],
  );

  async function logout() {
    await api.logout().catch(() => undefined);
    setSaveError(null);
    setPhase({ name: "signedOut" });
  }

  switch (phase.name) {
    case "loading":
      return (
        <main>
          <p className="muted" role="status">
            Carregando…
          </p>
        </main>
      );
    case "offline":
      return (
        <main>
          <div role="alert" className="error">
            <p>Não foi possível falar com o servidor. {phase.message}</p>
            <button type="button" onClick={retry}>
              Tentar de novo
            </button>
          </div>
        </main>
      );
    case "signedOut":
      return (
        <>
          <header className="app-header">
            <h1>GymEasy</h1>
          </header>
          <main>
            <AuthScreen
              api={api}
              onSignedIn={(signedIn) => {
                void enter(signedIn);
              }}
            />
          </main>
        </>
      );
    case "ready":
      return (
        <StoreProvider
          key={phase.version}
          initialState={{ ...phase.data, exercises: EXERCISE_LIBRARY }}
          onAction={handleAction}
        >
          <App
            account={
              <AccountScreen
                api={api}
                user={phase.user}
                onUserChange={(updated) => {
                  setPhase({ ...phase, user: updated });
                }}
                onDeleted={() => {
                  setSaveError(null);
                  setPhase({ name: "signedOut" });
                }}
              />
            }
            userName={phase.user.name}
            onLogout={() => void logout()}
            notice={saveError}
            onDismissNotice={() => {
              setSaveError(null);
            }}
          />
        </StoreProvider>
      );
  }
}
