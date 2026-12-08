// Guarda apenas a preferência "primeira abertura concluída" neste navegador.
// Não armazena dados de treino nem pessoais.

const KEY = "gymeasy.onboarding.done";

export function hasSeenOnboarding(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "true";
  } catch {
    return false;
  }
}

export function markOnboardingSeen(): void {
  try {
    window.localStorage.setItem(KEY, "true");
  } catch {
    // Armazenamento indisponível: a tela volta a aparecer na próxima abertura.
  }
}
