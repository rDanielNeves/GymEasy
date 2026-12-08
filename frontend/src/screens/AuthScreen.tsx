import { useId, useState, type SyntheticEvent } from "react";
import type { UserProfile } from "@gymeasy/shared";
import { ApiError, type Api } from "../api.js";

interface AuthScreenProps {
  readonly api: Api;
  readonly onSignedIn: (user: UserProfile) => void;
}

type Mode = "login" | "register";

/** Tela de entrada: login ou criação de conta. */
export function AuthScreen({ api, onSignedIn }: AuthScreenProps) {
  const idPrefix = useId();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isRegister = mode === "register";

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const user = isRegister
        ? await api.register(name, email, password)
        : await api.login(email, password);
      onSignedIn(user);
    } catch (caught) {
      setError(caught instanceof ApiError ? capitalize(caught.message) : "Algo deu errado.");
      setBusy(false);
    }
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  return (
    <section className="auth" aria-labelledby={`${idPrefix}-title`}>
      <p className="auth-tagline">Cada série conta. Cada quilo também.</p>
      <h2 id={`${idPrefix}-title`}>{isRegister ? "Crie sua conta" : "Entrar"}</h2>
      <p className="muted">
        {isRegister
          ? "Registre treinos e medidas e veja sua evolução semana a semana."
          : "Bom te ver de volta. Seu histórico está te esperando."}
      </p>

      <form className="card" onSubmit={handleSubmit} noValidate>
        {error ? (
          <div role="alert" className="error">
            {error}
          </div>
        ) : null}

        {isRegister ? (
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

        <div className="field">
          <label htmlFor={`${idPrefix}-password`}>Senha</label>
          <input
            id={`${idPrefix}-password`}
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            aria-describedby={isRegister ? `${idPrefix}-password-hint` : undefined}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
            }}
          />
          {isRegister ? (
            <p id={`${idPrefix}-password-hint`} className="hint">
              Pelo menos 8 caracteres.
            </p>
          ) : null}
        </div>

        <button type="submit" disabled={busy}>
          {isRegister ? "Criar conta" : "Entrar"}
        </button>
      </form>

      <p className="auth-switch">
        {isRegister ? "Já tem conta?" : "Ainda não tem conta?"}{" "}
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setMode(isRegister ? "login" : "register");
            setError(null);
          }}
        >
          {isRegister ? "Entrar" : "Criar conta"}
        </button>
      </p>
    </section>
  );
}

function capitalize(text: string): string {
  return (
    text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1) + (text.endsWith(".") ? "" : ".")
  );
}
