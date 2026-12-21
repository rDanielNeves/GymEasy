// Fila de envio e retrato local, guardados neste navegador para o app
// funcionar sem internet. Armazenamento indisponível nunca quebra o app.
import { EXERCISE_LIBRARY, type UserData, type UserProfile } from "@gymeasy/shared";
import { ApiError } from "../api.js";
import { appReducer, type Action } from "./store.js";

export type SendOutcome = "sent" | "retry" | "rejected" | "signedOut";

const DUPLICATE_IS_SAVED: ReadonlySet<Action["type"]> = new Set(["finishRun", "addMeasurement"]);
const MISSING_IS_DONE: ReadonlySet<Action["type"]> = new Set([
  "deleteWorkout",
  "deleteRun",
  "deleteMeasurement",
]);

/** Decide o que fazer com uma ação cujo envio falhou. */
export function classifyFailure(action: Action, error: unknown): SendOutcome {
  if (!(error instanceof ApiError)) return "retry";
  const { status } = error;
  if (status === 0 || status >= 500) return "retry";
  if (status === 401) return "signedOut";
  if (status === 409 && DUPLICATE_IS_SAVED.has(action.type)) return "sent";
  if (status === 404 && MISSING_IS_DONE.has(action.type)) return "sent";
  return "rejected";
}

function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Armazenamento indisponível: segue só em memória.
  }
}

const outboxKey = (userId: string) => `gymeasy.outbox.${userId}`;
const snapshotKey = (userId: string) => `gymeasy.snapshot.${userId}`;
const LAST_USER_KEY = "gymeasy.lastUser";

export function loadOutbox(userId: string): Action[] {
  const value = read(outboxKey(userId));
  return Array.isArray(value) ? (value as Action[]) : [];
}

export function saveOutbox(userId: string, actions: readonly Action[]): void {
  write(outboxKey(userId), actions.length === 0 ? null : actions);
}

export function loadSnapshot(userId: string): UserData | null {
  const value = read(snapshotKey(userId)) as UserData | null;
  return value && typeof value === "object" && Array.isArray(value.workouts) ? value : null;
}

export function saveSnapshot(userId: string, data: UserData): void {
  write(snapshotKey(userId), data);
}

export function clearSnapshot(userId: string): void {
  write(snapshotKey(userId), null);
}

export function rememberUser(user: UserProfile | null): void {
  write(LAST_USER_KEY, user);
}

export function loadLastUser(): UserProfile | null {
  const value = read(LAST_USER_KEY) as UserProfile | null;
  return value && typeof value === "object" && typeof value.id === "string" ? value : null;
}

/** Reaplica sobre os dados as ações ainda não confirmadas pelo servidor. */
export function applyActions(data: UserData, actions: readonly Action[]): UserData {
  const state = actions.reduce(appReducer, { ...data, exercises: EXERCISE_LIBRARY });
  return {
    workouts: state.workouts,
    runs: state.runs,
    measurements: state.measurements,
    decidedAt: state.decidedAt,
    notes: state.notes ?? {},
  };
}

/** Diz se este navegador deixa guardar dados (modo privado pode bloquear). */
export function storageWorks(): boolean {
  try {
    const probe = "gymeasy.probe";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}
