import { ApiError } from "../api.js";

/** Mensagem de erro pronta para a tela: a do servidor, com maiúscula e ponto final. */
export function friendlyError(caught: unknown): string {
  if (!(caught instanceof ApiError)) return "Algo deu errado.";
  const text = caught.message;
  return (
    text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1) + (text.endsWith(".") ? "" : ".")
  );
}
