import { useCallback, useEffect, useId, useState } from "react";
import type { FamilyOverview, OneTimeCode, UserProfile } from "@gymeasy/shared";
import type { Api } from "../api.js";
import { buildLink, type LinkCode } from "../links.js";
import { friendlyError } from "./messages.js";

interface FamilySectionProps {
  readonly api: Api;
  readonly user: UserProfile;
}

/** Link recém-gerado, mostrado uma vez para o administrador mandar a quem precisa. */
interface FreshLink {
  readonly url: string;
  readonly note: string;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function LinkBox({ link }: { readonly link: FreshLink }) {
  const id = useId();
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator.share === "function";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
    } catch {
      // Sem acesso à área de transferência: o link fica selecionado para copiar à mão.
      const input = document.getElementById(id);
      if (input instanceof HTMLInputElement) input.select();
    }
  }

  return (
    <div className="link-box">
      <label htmlFor={id}>Link para enviar</label>
      <input
        id={id}
        readOnly
        value={link.url}
        onFocus={(event) => {
          event.target.select();
        }}
      />
      <p className="hint">{link.note}</p>
      <div className="link-actions">
        <button type="button" onClick={() => void copy()}>
          {copied ? "Copiado!" : "Copiar link"}
        </button>
        {canShare ? (
          <button
            type="button"
            className="secondary"
            onClick={() => {
              navigator.share({ title: "GymEasy", url: link.url }).catch(() => undefined);
            }}
          >
            Compartilhar
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Seção de Minha conta só para quem administra: convites e links de nova senha. */
export function FamilySection({ api, user }: FamilySectionProps) {
  const headingId = useId();
  const [family, setFamily] = useState<FamilyOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<FreshLink | null>(null);

  const reload = useCallback(async () => {
    setFamily(await api.family());
  }, [api]);

  useEffect(() => {
    let active = true;
    api.family().then(
      (overview) => {
        if (active) setFamily(overview);
      },
      (caught: unknown) => {
        if (active) setError(friendlyError(caught));
      },
    );
    return () => {
      active = false;
    };
  }, [api]);

  async function act(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await reload();
    } catch (caught) {
      setError(friendlyError(caught));
    } finally {
      setBusy(false);
    }
  }

  function show(kind: LinkCode["kind"], code: OneTimeCode, note: string) {
    setLink({ url: buildLink(window.location.origin, { kind, token: code.token }), note });
  }

  return (
    <section className="card" aria-labelledby={headingId}>
      <h3 id={headingId}>Família</h3>
      <p className="muted">
        Só entra no app quem você convidar. Cada convite cria uma conta e vale por 7 dias.
      </p>
      {error ? (
        <div role="alert" className="error">
          {error}
        </div>
      ) : null}

      <button
        type="button"
        disabled={busy}
        onClick={() =>
          void act(async () => {
            const code = await api.createInvite();
            show("invite", code, `Vale até ${formatDate(code.expiresAt)}, para uma conta só.`);
          })
        }
      >
        Gerar convite
      </button>

      {link ? <LinkBox key={link.url} link={link} /> : null}

      {family === null ? (
        error ? null : (
          <p className="muted">Carregando…</p>
        )
      ) : (
        <>
          <h4>Quem usa o app</h4>
          <ul className="family-list">
            {family.members.map((member) => (
              <li key={member.id}>
                <span>
                  <strong>{member.name}</strong>
                  {member.id === user.id ? " (você)" : null}
                  <br />
                  <span className="muted">{member.email}</span>
                </span>
                {member.id === user.id ? null : (
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    aria-label={`Gerar link de nova senha para ${member.name}`}
                    onClick={() =>
                      void act(async () => {
                        const code = await api.createResetLink(member.id);
                        show(
                          "reset",
                          code,
                          `Link de nova senha para ${member.name}. Vale por 1 hora, uma vez só.`,
                        );
                      })
                    }
                  >
                    Nova senha
                  </button>
                )}
              </li>
            ))}
          </ul>

          {family.invites.length > 0 ? (
            <>
              <h4>Convites ainda não usados</h4>
              <ul className="family-list">
                {family.invites.map((invite) => (
                  <li key={invite.id}>
                    <span>Vence em {formatDate(invite.expiresAt)}</span>
                    <button
                      type="button"
                      className="secondary"
                      disabled={busy}
                      aria-label={`Cancelar convite que vence em ${formatDate(invite.expiresAt)}`}
                      onClick={() =>
                        void act(async () => {
                          await api.cancelInvite(invite.id);
                          setLink(null);
                        })
                      }
                    >
                      Cancelar
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      )}
    </section>
  );
}
