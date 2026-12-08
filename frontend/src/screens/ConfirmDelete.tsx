import { useEffect, useRef, useState } from "react";

interface ConfirmDeleteProps {
  /** O que será excluído, como aparece para a pessoa ("Treino A", "a sessão de 01/12/2026"). */
  readonly what: string;
  readonly onConfirm: () => void;
  /** Texto extra na confirmação, como o que acontece com dados ligados ao item. */
  readonly detail?: string;
}

/** Botão Excluir que pede confirmação na própria linha antes de apagar. */
export function ConfirmDelete({ what, onConfirm, detail }: ConfirmDeleteProps) {
  const [asking, setAsking] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasAsking = useRef(false);

  // Leva o foco para a pergunta ao abrir, e de volta ao botão Excluir ao cancelar.
  useEffect(() => {
    if (asking) confirmRef.current?.focus();
    else if (wasAsking.current) triggerRef.current?.focus();
    wasAsking.current = asking;
  }, [asking]);

  if (!asking) {
    return (
      <button
        ref={triggerRef}
        type="button"
        className="secondary"
        aria-label={`Excluir ${what}`}
        onClick={() => {
          setAsking(true);
        }}
      >
        Excluir
      </button>
    );
  }

  return (
    <div className="confirm" role="group" aria-label={`Confirmar exclusão de ${what}`}>
      <p>
        Excluir {what}? {detail ? `${detail} ` : ""}Não dá para desfazer.
      </p>
      <div className="actions">
        <button ref={confirmRef} type="button" onClick={onConfirm}>
          Sim, excluir
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setAsking(false);
          }}
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}
