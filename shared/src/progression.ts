import { validateLoadKg, validateReps, validateSetCount } from "./limits.js";

export type BodyPart = "upper" | "lower";
export type LoadType = "total" | "per_side";
export type SessionStatus = "finished" | "abandoned" | "in_progress";

export interface ExerciseProgressionConfig {
  readonly exerciseId: string;
  readonly bodyPart: BodyPart;
  readonly loadType: LoadType;
  /** Incremento na unidade registrada (kg total ou kg por halter/lado). */
  readonly incrementKg?: number;
}

export interface SetRecord {
  readonly setNumber: number;
  readonly reps: number;
  readonly loadKg: number;
}

export interface SessionRecord {
  readonly id: string;
  readonly exerciseId: string;
  readonly date: Date;
  readonly status: SessionStatus;
  readonly plannedSets: number;
  readonly targetReps: number;
  readonly targetLoadKg: number;
  readonly sets: readonly SetRecord[];
}

export interface IgnoredSession {
  readonly sessionId: string;
  readonly reason: string;
}

export type ProgressionSuggestion =
  | { readonly kind: "increase"; readonly suggestedLoadKg: number; readonly reason: string }
  | { readonly kind: "maintain"; readonly reason: string }
  | { readonly kind: "none"; readonly reason: string };

export interface ProgressionResult {
  readonly suggestion: ProgressionSuggestion;
  readonly ignored: readonly IgnoredSession[];
}

export interface ProgressionOptions {
  /** Momento em que o usuário recusou a última sugestão. */
  readonly refusedAt?: Date;
}

export const DEFAULT_INCREMENT_KG: Readonly<Record<BodyPart, number>> = {
  upper: 2.5,
  lower: 5,
};

const CONSECUTIVE_SESSIONS = 2;
const SESSIONS_AFTER_REFUSAL = 2;
const MAX_LOAD_KG = 500;

/** Uma sessão cumpre a meta se todas as séries planejadas existem e atingem reps e carga alvo. */
export function isSessionMet(session: SessionRecord): boolean {
  const bySetNumber = new Map(session.sets.map((set) => [set.setNumber, set]));
  for (let setNumber = 1; setNumber <= session.plannedSets; setNumber++) {
    const set = bySetNumber.get(setNumber);
    if (!set) return false;
    if (set.reps < session.targetReps || set.loadKg < session.targetLoadKg) return false;
  }
  return true;
}

export function evaluateProgression(
  config: ExerciseProgressionConfig,
  sessions: readonly SessionRecord[],
  options: ProgressionOptions = {},
): ProgressionResult {
  const ignored: IgnoredSession[] = [];
  const incrementKg = config.incrementKg ?? DEFAULT_INCREMENT_KG[config.bodyPart];

  if (!Number.isFinite(incrementKg) || incrementKg <= 0) {
    return {
      suggestion: { kind: "none", reason: "incremento inválido: deve ser maior que zero" },
      ignored,
    };
  }

  const valid = collectValidSessions(config.exerciseId, sessions, ignored);

  if (options.refusedAt !== undefined) {
    const refusedTime = options.refusedAt.getTime();
    const newer = valid.filter((session) => session.date.getTime() > refusedTime);
    if (newer.length < SESSIONS_AFTER_REFUSAL) {
      return {
        suggestion: {
          kind: "none",
          reason:
            "sugestão suspensa após recusa: aguardando duas novas sessões finalizadas e válidas",
        },
        ignored,
      };
    }
  }

  const last = valid.at(-1);
  const previous = valid.at(-2);
  if (!last || !previous || valid.length < CONSECUTIVE_SESSIONS) {
    return {
      suggestion: { kind: "none", reason: "sessões finalizadas e válidas insuficientes" },
      ignored,
    };
  }

  const previousMet = isSessionMet(previous);
  const lastMet = isSessionMet(last);

  if (previousMet && lastMet) {
    const baseLoadKg = last.sets.reduce((max, set) => Math.max(max, set.loadKg), 0);
    const suggestedLoadKg = roundKg(baseLoadKg + incrementKg);
    if (suggestedLoadKg > MAX_LOAD_KG) {
      return {
        suggestion: {
          kind: "none",
          reason: "carga sugerida ultrapassa o limite de 500 kg",
        },
        ignored,
      };
    }
    return {
      suggestion: {
        kind: "increase",
        suggestedLoadKg,
        reason: "meta cumprida em todas as séries nas duas últimas sessões",
      },
      ignored,
    };
  }

  if (!previousMet && !lastMet) {
    return {
      suggestion: {
        kind: "maintain",
        reason: "meta não cumprida nas duas últimas sessões: manter a carga",
      },
      ignored,
    };
  }

  return {
    suggestion: { kind: "none", reason: "resultado misto nas duas últimas sessões" },
    ignored,
  };
}

function collectValidSessions(
  exerciseId: string,
  sessions: readonly SessionRecord[],
  ignored: IgnoredSession[],
): SessionRecord[] {
  const seenIds = new Set<string>();
  const seenSlots = new Set<string>();
  const valid: SessionRecord[] = [];

  for (const session of sessions) {
    if (session.exerciseId !== exerciseId) continue;

    const statusReason = ignoredStatusReason(session.status);
    if (statusReason) {
      ignored.push({ sessionId: session.id, reason: statusReason });
      continue;
    }

    // Duplicada: mesmo id, ou mesmo exercício no mesmo instante.
    const slot = String(session.date.getTime());
    if (seenIds.has(session.id) || seenSlots.has(slot)) {
      ignored.push({ sessionId: session.id, reason: "sessão duplicada" });
      continue;
    }
    seenIds.add(session.id);
    seenSlots.add(slot);

    const error = sessionValidationError(session);
    if (error) {
      ignored.push({ sessionId: session.id, reason: `sessão inválida: ${error}` });
      continue;
    }
    valid.push(session);
  }

  return valid.sort((a, b) => a.date.getTime() - b.date.getTime());
}

function ignoredStatusReason(status: SessionStatus): string | null {
  if (status === "abandoned") return "sessão abandonada";
  if (status === "in_progress") return "sessão em andamento";
  return null;
}

function sessionValidationError(session: SessionRecord): string | null {
  if (Number.isNaN(session.date.getTime())) return "data inválida";

  const errors: (string | null)[] = [
    validateSetCount(session.plannedSets),
    validateReps(session.targetReps),
    validateLoadKg(session.targetLoadKg),
  ];

  const setNumbers = new Set<number>();
  for (const set of session.sets) {
    errors.push(validateReps(set.reps), validateLoadKg(set.loadKg));
    if (
      !Number.isInteger(set.setNumber) ||
      set.setNumber < 1 ||
      set.setNumber > session.plannedSets
    ) {
      errors.push("número de série fora do planejado");
    }
    if (setNumbers.has(set.setNumber)) errors.push("série duplicada");
    setNumbers.add(set.setNumber);
  }

  return errors.find((error): error is string => error !== null) ?? null;
}

function roundKg(value: number): number {
  return Math.round(value * 100) / 100;
}
