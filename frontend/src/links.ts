// Links de convite e de nova senha. O código vai depois do "#": essa parte do endereço não é
// enviada ao servidor, então não aparece em logs de acesso nem em cabeçalhos Referer.

export type LinkCode = { readonly kind: "invite" | "reset"; readonly token: string };

const KEYS = { invite: "convite", reset: "nova-senha" } as const;

/** Lê o código de um endereço como https://app/#convite=XYZ. */
export function readLinkCode(hash: string): LinkCode | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  for (const kind of ["invite", "reset"] as const) {
    const token = params.get(KEYS[kind])?.trim();
    if (token) return { kind, token };
  }
  return null;
}

export function buildLink(origin: string, code: LinkCode): string {
  return `${origin}/#${KEYS[code.kind]}=${encodeURIComponent(code.token)}`;
}

/** Tira o código do endereço, para ele não ficar no histórico nem ser reaproveitado. */
export function clearLinkCode(): void {
  if (window.location.hash === "") return;
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
}
