// Duração do descanso e aviso sonoro, lembrados neste aparelho.
export const DEFAULT_SECONDS = 90;
export const MIN_SECONDS = 1;
export const MAX_SECONDS = 600;

export interface RestPreferences {
  readonly seconds: number;
  readonly sound: boolean;
}

const KEY = "gymeasy.rest";

export function isValidRest(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= MIN_SECONDS &&
    value <= MAX_SECONDS
  );
}

export function loadRestPreferences(): RestPreferences {
  try {
    const saved = JSON.parse(
      window.localStorage.getItem(KEY) ?? "{}",
    ) as Partial<RestPreferences> | null;
    return {
      seconds: isValidRest(saved?.seconds) ? saved.seconds : DEFAULT_SECONDS,
      sound: saved?.sound === true,
    };
  } catch {
    return { seconds: DEFAULT_SECONDS, sound: false };
  }
}

export function saveRestPreferences(preferences: RestPreferences): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(preferences));
  } catch {
    // Armazenamento indisponível: vale só para esta sessão.
  }
}
