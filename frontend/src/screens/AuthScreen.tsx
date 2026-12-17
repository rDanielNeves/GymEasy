import { useId, useState, type SyntheticEvent } from "react";
import type { UserProfile } from "@gymeasy/shared";
import type { Api } from "../api.js";
import { clearLinkCode, readLinkCode, type LinkCode } from "../links.js";
import { friendlyError } from "./messages.js";

interface AuthScreenProps {
  readonly api: Api;
  readonly onSignedIn: (user: UserProfile) => void;
}

type Mode = "login" | "register" | "reset";

const TEXTS: Record<Mode, { title: string; lead: string; submit: string }> = {
  login: {
    title: "Entrar",
    lead: "Bom te ver de volta. Seu histórico está te esperando.",
    submit: "Entrar",
  },
  register: {
    title: "Crie sua conta",
    lead: "Você recebeu um convite. Registre treinos e medidas e veja sua evolução semana a semana.",
    submit: "Criar conta",
  },
  reset: {
    title: "Nova senha",
    lead: "Escolha uma nova senha. Os outros aparelhos logados na sua conta vão sair.",
    submit: "Salvar nova senha",
  },
};

function initialMode(code: LinkCode | null): Mode {
  if (code?.kind === "invite") return "register";
  if (code?.kind === "reset") return "reset";
  return "login";
}

/**
 * Tela de entrar. Criar conta só com um link de convite (#convite=...), e trocar uma senha
 * esquecida só com um link gerado por quem administra o app (#nova-senha=...).
 */
export function AuthScreen({ api, onSignedIn }: AuthScreenProps) {
  const idPrefix = useId();
  const [code] = useState(() => readLinkCode(window.location.hash));
  const [mode, setMode] = useState<Mode>(() => initialMode(code));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const texts = TEXTS[mode];
  const choosesPassword = mode !== "login";

  async function submit() {
    if (mode === "reset" && password !== repeat) {
      setError("A nova senha e a confirmação estão diferentes.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let user: UserProfile;
      if (mode === "register") user = await api.register(name, email, password, code?.token);
      else if (mode === "reset") user = await api.resetPassword(code?.token ?? "", password);
      else user = await api.login(email, password);
      clearLinkCode();
      onSignedIn(user);
    } catch (caught) {
      setError(friendlyError(caught));
      setBusy(false);
    }
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  function switchTo(next: Mode) {
    setMode(next);
    setError(null);
  }

  return (
    <section className="auth" aria-labelledby={`${idPrefix}-title`}>
      <p className="auth-tagline">Cada série conta. Cada quilo também.</p>
      <h2 id={`${idPrefix}-title`}>{texts.title}</h2>
      <p className="muted">{texts.lead}</p>

      <form className="card" onSubmit={handleSubmit} noValidate>
        {error ? (
          <div role="alert" className="error">
            {error}
          </div>
        ) : null}

        {mode === "register" ? (
          <div className="field">
            <label htmlFor={`${idPrefix}-name`}>Nome</label>
            <input
              id={`${idPrefix}-name`}
              autoComplete="name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
            />
          </div>
        ) : null}

        {mode === "reset" ? null : (
          <div className="field">
            <label htmlFor={`${idPrefix}-email`}>E-mail</label>
            <input
              id={`${idPrefix}-email`}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
            />
          </div>
        )}

        <div className="field">
          <label htmlFor={`${idPrefix}-password`}>
            {mode === "reset" ? "Nova senha" : "Senha"}
          </label>
          <input
            id={`${idPrefix}-password`}
            type="password"
            autoComplete={choosesPassword ? "new-password" : "current-password"}
            aria-describedby={choosesPassword ? `${idPrefix}-password-hint` : undefined}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
            }}
          />
          {choosesPassword ? (
            <p id={`${idPrefix}-password-hint`} className="hint">
              Pelo menos 8 caracteres.
            </p>
          ) : null}
        </div>

        {mode === "reset" ? (
          <div className="field">
            <label htmlFor={`${idPrefix}-repeat`}>Repita a nova senha</label>
            <input
              id={`${idPrefix}-repeat`}
              type="password"
              autoComplete="new-password"
              value={repeat}
              onChange={(event) => {
                setRepeat(event.target.value);
              }}
            />
          </div>
        ) : null}

        <button type="submit" disabled={busy}>
          {texts.submit}
        </button>
      </form>

      {mode === "login" ? (
        <p className="auth-switch muted">
          Ainda não tem conta ou esqueceu a senha? Peça um link a quem administra o app.
          {code ? (
            <>
              {" "}
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  switchTo(initialMode(code));
                }}
              >
                Voltar ao link recebido
              </button>
            </>
          ) : null}
        </p>
      ) : (
        <p className="auth-switch">
          {mode === "register" ? "Já tem conta?" : "Lembrou a senha?"}{" "}
          <button
            type="button"
            className="secondary"
            onClick={() => {
              switchTo("login");
            }}
          >
            Entrar
          </button>
        </p>
      )}
    </section>
  );
}
