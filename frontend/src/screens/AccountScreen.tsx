import { useId, useState, type SyntheticEvent } from "react";
import type { UserProfile } from "@gymeasy/shared";
import type { Api } from "../api.js";
import { FamilySection } from "./FamilySection.js";
import { friendlyError } from "./messages.js";

interface AccountScreenProps {
  readonly api: Api;
  readonly user: UserProfile;
  readonly onUserChange: (user: UserProfile) => void;
  /** A conta foi excluída: o app volta para a tela de entrar. */
  readonly onDeleted: () => void;
}

type Status =
  | { readonly kind: "idle" }
  | { readonly kind: "busy" }
  | { readonly kind: "error"; readonly message: string }
  | { readonly kind: "done"; readonly message: string };

const IDLE: Status = { kind: "idle" };

/** Estado de envio de um formulário: ocupado, erro ou sucesso. */
function useSubmit() {
  const [status, setStatus] = useState<Status>(IDLE);
  async function run(action: () => Promise<string | null>) {
    setStatus({ kind: "busy" });
    try {
      const message = await action();
      setStatus(message ? { kind: "done", message } : IDLE);
    } catch (caught) {
      setStatus({ kind: "error", message: friendlyError(caught) });
    }
  }
  function fail(message: string) {
    setStatus({ kind: "error", message });
  }
  return { status, run, fail };
}

function StatusMessage({ status }: { readonly status: Status }) {
  if (status.kind === "error") {
    return (
      <div role="alert" className="error">
        {status.message}
      </div>
    );
  }
  if (status.kind === "done") {
    return (
      <p role="status" className="success">
        {status.message}
      </p>
    );
  }
  return null;
}

export function AccountScreen({ api, user, onUserChange, onDeleted }: AccountScreenProps) {
  const idPrefix = useId();

  const [name, setName] = useState(user.name);
  const nameForm = useSubmit();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const passwordForm = useSubmit();

  const [deletePassword, setDeletePassword] = useState("");
  const [deleteChecked, setDeleteChecked] = useState(false);
  const deleteForm = useSubmit();

  function saveName(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    void nameForm.run(async () => {
      const updated = await api.updateProfile(name);
      onUserChange(updated);
      setName(updated.name);
      return "Nome atualizado.";
    });
  }

  function savePassword(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword !== repeatPassword) {
      passwordForm.fail("A nova senha e a confirmação estão diferentes.");
      return;
    }
    void passwordForm.run(async () => {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setRepeatPassword("");
      return "Senha trocada. Os outros aparelhos logados na sua conta saíram.";
    });
  }

  function deleteAccount(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!deleteChecked) {
      deleteForm.fail("Marque a caixa confirmando que entende que tudo será apagado.");
      return;
    }
    void deleteForm.run(async () => {
      await api.deleteAccount(deletePassword);
      onDeleted();
      return null;
    });
  }

  return (
    <section>
      <h2>Minha conta</h2>
      <p className="muted">E-mail: {user.email}</p>

      <form className="card" onSubmit={saveName} noValidate aria-labelledby={`${idPrefix}-name-h`}>
        <h3 id={`${idPrefix}-name-h`}>Nome</h3>
        <StatusMessage status={nameForm.status} />
        <div className="field">
          <label htmlFor={`${idPrefix}-name`}>Como quer ser chamado</label>
          <input
            id={`${idPrefix}-name`}
            autoComplete="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </div>
        <button type="submit" disabled={nameForm.status.kind === "busy"}>
          Salvar nome
        </button>
      </form>

      <form
        className="card"
        onSubmit={savePassword}
        noValidate
        aria-labelledby={`${idPrefix}-pw-h`}
      >
        <h3 id={`${idPrefix}-pw-h`}>Trocar senha</h3>
        <StatusMessage status={passwordForm.status} />
        <div className="field">
          <label htmlFor={`${idPrefix}-current`}>Senha atual</label>
          <input
            id={`${idPrefix}-current`}
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => {
              setCurrentPassword(event.target.value);
            }}
          />
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-new`}>Nova senha</label>
          <input
            id={`${idPrefix}-new`}
            type="password"
            autoComplete="new-password"
            aria-describedby={`${idPrefix}-new-hint`}
            value={newPassword}
            onChange={(event) => {
              setNewPassword(event.target.value);
            }}
          />
          <p id={`${idPrefix}-new-hint`} className="hint">
            Pelo menos 8 caracteres.
          </p>
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-repeat`}>Repita a nova senha</label>
          <input
            id={`${idPrefix}-repeat`}
            type="password"
            autoComplete="new-password"
            value={repeatPassword}
            onChange={(event) => {
              setRepeatPassword(event.target.value);
            }}
          />
        </div>
        <button type="submit" disabled={passwordForm.status.kind === "busy"}>
          Trocar senha
        </button>
      </form>

      {user.isAdmin ? <FamilySection api={api} user={user} /> : null}

      <form
        className="card danger-zone"
        onSubmit={deleteAccount}
        noValidate
        aria-labelledby={`${idPrefix}-del-h`}
      >
        <h3 id={`${idPrefix}-del-h`}>Excluir conta</h3>
        <p>
          Apaga sua conta e tudo que está nela: treinos, sessões, medidas e sugestões. Não dá para
          desfazer.
        </p>
        <StatusMessage status={deleteForm.status} />
        <div className="field">
          <label htmlFor={`${idPrefix}-del-pw`}>Sua senha</label>
          <input
            id={`${idPrefix}-del-pw`}
            type="password"
            autoComplete="current-password"
            value={deletePassword}
            onChange={(event) => {
              setDeletePassword(event.target.value);
            }}
          />
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={deleteChecked}
            onChange={(event) => {
              setDeleteChecked(event.target.checked);
            }}
          />
          Entendo que todos os meus dados serão apagados
        </label>
        <button type="submit" disabled={deleteForm.status.kind === "busy"}>
          Excluir minha conta
        </button>
      </form>
    </section>
  );
}
