// Treino em andamento, guardado neste aparelho a cada mudança: se o celular
// fechar o app no meio da sessão, nada se perde. Um rascunho por treino e conta.
import type { WorkoutExercise } from "./types.js";

export interface DraftSet {
  readonly reps: string;
  readonly load: string;
  readonly done: boolean;
}

export type DraftRows = Readonly<Record<string, readonly DraftSet[]>>;

export interface SessionDraft {
  readonly workoutId: string;
  /** Id que a sessão terá no histórico: finalizar duas vezes não a duplica no servidor. */
  readonly runId: string;
  readonly startedAt: string;
  /** Exercícios desta sessão, com as trocas "só hoje". */
  readonly items: readonly WorkoutExercise[];
  readonly rows: DraftRows;
  /** Momento da última mudança (ms). */
  readonly savedAt: number;
}

type Drafts = Record<string, SessionDraft>;

const draftKey = (userId: string | null) => `gymeasy.session.${userId ?? "local"}`;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDraftSet(value: unknown): boolean {
  return (
    isObject(value) &&
    typeof value.reps === "string" &&
    typeof value.load === "string" &&
    typeof value.done === "boolean"
  );
}

function isDraft(value: unknown): value is SessionDraft {
  return (
    isObject(value) &&
    typeof value.workoutId === "string" &&
    typeof value.runId === "string" &&
    typeof value.startedAt === "string" &&
    !Number.isNaN(Date.parse(value.startedAt)) &&
    typeof value.savedAt === "number" &&
    Array.isArray(value.items) &&
    value.items.every((item) => isObject(item) && typeof item.exerciseId === "string") &&
    isObject(value.rows) &&
    Object.values(value.rows).every((rows) => Array.isArray(rows) && rows.every(isDraftSet))
  );
}

function readDrafts(userId: string | null): Drafts {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(draftKey(userId)) ?? "{}");
    if (!isObject(value)) return {};
    const valid: Drafts = {};
    for (const [workoutId, draft] of Object.entries(value)) {
      if (isDraft(draft)) valid[workoutId] = draft;
    }
    return valid;
  } catch {
    return {};
  }
}

function writeDrafts(userId: string | null, drafts: Drafts): void {
  try {
    if (Object.keys(drafts).length === 0) window.localStorage.removeItem(draftKey(userId));
    else window.localStorage.setItem(draftKey(userId), JSON.stringify(drafts));
  } catch {
    // Armazenamento indisponível: a sessão segue só em memória.
  }
}

export function loadSessionDraft(userId: string | null, workoutId: string): SessionDraft | null {
  return readDrafts(userId)[workoutId] ?? null;
}

/** O rascunho mexido por último, entre os treinos informados (ou todos). */
export function latestSessionDraft(
  userId: string | null,
  workoutIds?: readonly string[],
): SessionDraft | null {
  const drafts = Object.values(readDrafts(userId))
    .filter((draft) => !workoutIds || workoutIds.includes(draft.workoutId))
    .sort((a, b) => b.savedAt - a.savedAt);
  return drafts[0] ?? null;
}

export function saveSessionDraft(userId: string | null, draft: SessionDraft): void {
  writeDrafts(userId, { ...readDrafts(userId), [draft.workoutId]: draft });
}

export function clearSessionDraft(userId: string | null, workoutId: string): void {
  const others = Object.entries(readDrafts(userId)).filter(([id]) => id !== workoutId);
  writeDrafts(userId, Object.fromEntries(others));
}

export function clearSessionDrafts(userId: string | null): void {
  writeDrafts(userId, {});
}

export function countDoneSets(draft: SessionDraft): number {
  return Object.values(draft.rows)
    .flat()
    .filter((row) => row.done).length;
}

/** "10/01 às 09:00", no horário do aparelho. */
export function describeStart(startedAt: string): string {
  const date = new Date(startedAt);
  const day = date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  const time = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${day} às ${time}`;
}
