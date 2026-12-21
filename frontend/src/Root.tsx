import { useCallback, useEffect, useRef, useState } from "react";
import { EXERCISE_LIBRARY, type UserData, type UserProfile } from "@gymeasy/shared";
import { ApiError, type Api } from "./api.js";
import { App } from "./App.js";
import { AccountScreen } from "./screens/AccountScreen.js";
import { AuthScreen } from "./screens/AuthScreen.js";
import {
  applyActions,
  clearSnapshot,
  loadLastUser,
  loadOutbox,
  loadSnapshot,
  rememberUser,
  saveOutbox,
  saveSnapshot,
} from "./state/outbox.js";
import { clearSessionDrafts } from "./state/session-draft.js";
import { StoreProvider, type Action } from "./state/store.js";
import type { AppState } from "./state/types.js";
import { createSyncer, type Syncer } from "./state/syncer.js";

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

type Ready = Extract<Phase, { name: "ready" }>;

const RETRY_EVERY_MS = 30_000;

const SESSION_EXPIRED =
  "Sua sessão expirou. Suas alterações estão guardadas neste aparelho: saia e entre de novo para enviá-las.";

/** Dados na tela: o que o servidor confirmou mais o que ainda aguarda envio. */
function withPending(userId: string, data: UserData): UserData {
  return applyActions(data, loadOutbox(userId));
}

async function openAccount(api: Api, user: UserProfile, version: number): Promise<Ready> {
  const data = await api.loadData();
  rememberUser(user);
  saveSnapshot(user.id, data);
  return { name: "ready", user, data: withPending(user.id, data), version };
}

function isNetworkFailure(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 0 || error.status >= 500);
}

/** Descobre se há sessão e, se houver, carrega os dados da conta. */
async function resumeSession(api: Api): Promise<Phase> {
  try {
    const user = await api.me();
    return user ? await openAccount(api, user, 0) : { name: "signedOut" };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return { name: "signedOut" };
    if (isNetworkFailure(error)) {
      // Sem internet: abre com o último retrato guardado neste aparelho.
      const user = loadLastUser();
      const snapshot = user ? loadSnapshot(user.id) : null;
      if (user && snapshot) {
        return { name: "ready", user, data: withPending(user.id, snapshot), version: 0 };
      }
    }
    return { name: "offline", message: error instanceof Error ? error.message : "" };
  }
}

function describePending(pending: number, offline: boolean): string | null {
  if (pending === 0) return null;
  const changes = `${String(pending)} alteraç${pending === 1 ? "ão" : "ões"} aguardando envio`;
  return offline ? `Sem conexão — ${changes}` : changes;
}

/** Decide entre a tela de acesso e o app, e liga o app ao servidor. */
export function Root({ api }: RootProps) {
  const [phase, setPhase] = useState<Phase>({ name: "loading" });
  const [notice, setNotice] = useState<string | null>(null);
  const [sync, setSync] = useState({ pending: 0, offline: false });
  const [refreshed, setRefreshed] = useState<AppState | null>(null);
  const syncer = useRef<Syncer | null>(null);

  useEffect(() => {
    let active = true;
    void resumeSession(api).then((next) => {
      if (active) setPhase(next);
    });
    return () => {
      active = false;
    };
  }, [api]);

  const enter = useCallback(
    async (user: UserProfile) => {
      const next = await openAccount(api, user, 0);
      setRefreshed(null);
      setPhase((previous) => ({
        ...next,
        version: (previous.name === "ready" ? previous.version : 0) + 1,
      }));
    },
    [api],
  );

  const user = phase.name === "ready" ? phase.user : null;
  const userId = user?.id ?? null;

  // Um sincronizador por conta: envia a fila ao entrar, quando a conexão
  // volta e de tempos em tempos.
  useEffect(() => {
    if (!userId) return;
    const current = createSyncer(api, userId, {
      onPendingChange(pending, offline) {
        setSync({ pending, offline });
      },
      onRejected(_action, message) {
        setNotice(`Não foi possível salvar uma alteração: ${message}. Ela foi descartada.`);
        // Volta ao que está salvo, sem remontar a tela: uma sessão aberta continua.
        void api
          .loadData()
          .then((data) => {
            saveSnapshot(userId, data);
            setRefreshed({ ...withPending(userId, data), exercises: EXERCISE_LIBRARY });
          })
          .catch(() => undefined);
      },
      onSignedOut() {
        // Não fecha a tela (pode haver um treino em andamento); a fila fica
        // guardada e é enviada depois de entrar de novo.
        setNotice(SESSION_EXPIRED);
      },
    });
    syncer.current = current;
    const flush = () => {
      void current.flush();
    };
    flush();
    window.addEventListener("online", flush);
    const timer = window.setInterval(flush, RETRY_EVERY_MS);
    return () => {
      current.dispose();
      window.removeEventListener("online", flush);
      window.clearInterval(timer);
      if (syncer.current === current) syncer.current = null;
      setSync({ pending: 0, offline: false });
    };
  }, [api, userId]);

  function retry() {
    setPhase({ name: "loading" });
    void resumeSession(api).then(setPhase);
  }

  const handleAction = useCallback(
    (action: Action) => {
      if (syncer.current) {
        syncer.current.enqueue(action);
      } else if (userId) {
        // Ainda sem sincronizador: guarda para o próximo envio.
        saveOutbox(userId, [...loadOutbox(userId), action]);
      }
    },
    [userId],
  );

  function forget(signedOutUser: UserProfile) {
    rememberUser(null);
    clearSnapshot(signedOutUser.id);
  }

  async function logout() {
    await api.logout().catch(() => undefined);
    // A fila fica: é enviada quando esta conta entrar de novo.
    if (user) forget(user);
    setNotice(null);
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
          refreshed={refreshed}
        >
          <App
            account={
              <AccountScreen
                api={api}
                user={phase.user}
                onUserChange={(updated) => {
                  rememberUser(updated);
                  setPhase({ ...phase, user: updated });
                }}
                onDeleted={() => {
                  // Conta excluída: nada dela fica neste aparelho.
                  forget(phase.user);
                  saveOutbox(phase.user.id, []);
                  clearSessionDrafts(phase.user.id);
                  setNotice(null);
                  setPhase({ name: "signedOut" });
                }}
              />
            }
            userName={phase.user.name}
            onLogout={() => void logout()}
            notice={notice}
            onDismissNotice={() => {
              setNotice(null);
            }}
            syncStatus={describePending(sync.pending, sync.offline)}
            userId={phase.user.id}
          />
        </StoreProvider>
      );
  }
}
