// Tipos de dados trocados entre frontend e backend.
import type { MeasurementType } from "./limits.js";
import type { BodyPart, LoadType, SetRecord } from "./progression.js";

export interface Exercise {
  readonly id: string;
  readonly name: string;
  readonly muscleGroup: string;
  readonly bodyPart: BodyPart;
  readonly loadType: LoadType;
}

export interface WorkoutExercise {
  readonly exerciseId: string;
  readonly plannedSets: number;
  readonly targetReps: number;
  readonly targetLoadKg: number;
}

export interface Workout {
  readonly id: string;
  readonly name: string;
  readonly muscleGroup: string;
  readonly exercises: readonly WorkoutExercise[];
}

/** Exercício tal como foi realizado em uma sessão, com a meta vigente naquele dia. */
export interface RunExercise {
  readonly exerciseId: string;
  readonly plannedSets: number;
  readonly targetReps: number;
  readonly targetLoadKg: number;
  readonly sets: readonly SetRecord[];
}

export interface WorkoutRun {
  readonly id: string;
  readonly workoutId: string;
  readonly workoutName: string;
  /** ISO 8601. */
  readonly startedAt: string;
  readonly exercises: readonly RunExercise[];
}

/** Medida corporal registrada em uma data (AAAA-MM-DD). */
export interface MeasurementEntry {
  readonly id: string;
  readonly type: MeasurementType;
  readonly date: string;
  readonly value: number;
}

/** Dados pessoais do usuário, como a API devolve em GET /api/data. */
export interface UserData {
  readonly workouts: readonly Workout[];
  readonly runs: readonly WorkoutRun[];
  readonly measurements: readonly MeasurementEntry[];
  /**
   * Momento (ISO) da última decisão sobre a sugestão de um exercício num treino,
   * chave `${workoutId}:${exerciseId}`. Aceitar, ajustar ou recusar conta como decisão:
   * só sessões posteriores entram na próxima avaliação.
   */
  readonly decidedAt: Readonly<Record<string, string>>;
  /**
   * Anotação da pessoa por exercício, pelo id. Ausente em dados guardados no aparelho
   * por versões antigas do app.
   */
  readonly notes?: Readonly<Record<string, string>>;
}

export interface UserProfile {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  /** Administra a família: convida pessoas e gera links de nova senha. */
  readonly isAdmin: boolean;
}

/** Pessoa com conta no app, como o administrador a vê. */
export interface FamilyMember {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly isAdmin: boolean;
}

/** Convite ainda não usado e dentro do prazo. O código não volta: só aparece ao ser criado. */
export interface PendingInvite {
  readonly id: string;
  /** ISO 8601. */
  readonly expiresAt: string;
}

/** Resposta de GET /api/family. */
export interface FamilyOverview {
  readonly members: readonly FamilyMember[];
  readonly invites: readonly PendingInvite[];
}

/** Código de uso único recém-criado (convite ou nova senha), para montar o link. */
export interface OneTimeCode {
  readonly token: string;
  /** ISO 8601. */
  readonly expiresAt: string;
}

/** Corpo de POST /api/decisions. loadKg null significa recusa da sugestão. */
export interface LoadDecisionInput {
  readonly workoutId: string;
  readonly exerciseId: string;
  readonly loadKg: number | null;
  /** ISO 8601. */
  readonly at: string;
}

export function decisionKey(workoutId: string, exerciseId: string): string {
  return `${workoutId}:${exerciseId}`;
}
