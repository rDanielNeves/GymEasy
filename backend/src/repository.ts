import { decisionKey, type UserData } from "@gymeasy/shared";
import type { PrismaClient } from "./generated/prisma/client.js";
import type {
  DecisionInput,
  MeasurementInput,
  NoteInput,
  RunInput,
  WorkoutInput,
} from "./schemas.js";

// Acesso a dados. Toda operação recebe o userId da sessão e só toca dados desse usuário.

export type SaveResult = "ok" | "not_found" | "conflict";

export async function loadUserData(prisma: PrismaClient, userId: string): Promise<UserData> {
  const [workouts, runs, measurements, decisions, notes] = await Promise.all([
    prisma.workout.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      include: { exercises: { orderBy: { position: "asc" } } },
    }),
    prisma.workoutRun.findMany({
      where: { userId },
      orderBy: { startedAt: "asc" },
      include: {
        exercises: {
          orderBy: { position: "asc" },
          include: { sets: { orderBy: { setNumber: "asc" } } },
        },
      },
    }),
    prisma.measurement.findMany({ where: { userId }, orderBy: { date: "asc" } }),
    prisma.loadDecision.findMany({ where: { userId } }),
    prisma.exerciseNote.findMany({ where: { userId } }),
  ]);

  return {
    workouts: workouts.map((workout) => ({
      id: workout.id,
      name: workout.name,
      muscleGroup: workout.muscleGroup,
      exercises: workout.exercises.map((item) => ({
        exerciseId: item.exerciseId,
        plannedSets: item.plannedSets,
        targetReps: item.targetReps,
        targetLoadKg: item.targetLoadKg,
      })),
    })),
    runs: runs.map((run) => ({
      id: run.id,
      workoutId: run.workoutId,
      workoutName: run.workoutName,
      startedAt: run.startedAt.toISOString(),
      exercises: run.exercises.map((item) => ({
        exerciseId: item.exerciseId,
        plannedSets: item.plannedSets,
        targetReps: item.targetReps,
        targetLoadKg: item.targetLoadKg,
        sets: item.sets.map((set) => ({
          setNumber: set.setNumber,
          reps: set.reps,
          loadKg: set.loadKg,
        })),
      })),
    })),
    measurements: measurements.map((entry) => ({
      id: entry.id,
      type: entry.type,
      date: entry.date.toISOString().slice(0, 10),
      value: entry.value,
    })),
    decidedAt: Object.fromEntries(
      decisions.map((decision) => [
        decisionKey(decision.workoutId, decision.exerciseId),
        decision.decidedAt.toISOString(),
      ]),
    ),
    notes: Object.fromEntries(notes.map((note) => [note.exerciseId, note.text])),
  };
}

/** Cria ou substitui um treino do usuário. Um id de outro usuário conta como inexistente. */
export async function saveWorkout(
  prisma: PrismaClient,
  userId: string,
  workoutId: string,
  input: WorkoutInput,
): Promise<SaveResult> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.workout.findUnique({ where: { id: workoutId } });
    if (existing && existing.userId !== userId) return "not_found";

    if (existing) {
      await tx.workoutExercise.deleteMany({ where: { workoutId } });
      await tx.workout.update({
        where: { id: workoutId },
        data: { name: input.name, muscleGroup: input.muscleGroup },
      });
    } else {
      await tx.workout.create({
        data: { id: workoutId, userId, name: input.name, muscleGroup: input.muscleGroup },
      });
    }
    await tx.workoutExercise.createMany({
      data: input.exercises.map((item, position) => ({ ...item, workoutId, position })),
    });
    return "ok";
  });
}

export async function saveRun(
  prisma: PrismaClient,
  userId: string,
  input: RunInput,
): Promise<SaveResult> {
  return prisma.$transaction(async (tx) => {
    const workout = await tx.workout.findFirst({ where: { id: input.workoutId, userId } });
    if (!workout) return "not_found";
    if (await tx.workoutRun.findUnique({ where: { id: input.id } })) return "conflict";

    await tx.workoutRun.create({
      data: {
        id: input.id,
        userId,
        workoutId: input.workoutId,
        workoutName: input.workoutName,
        startedAt: new Date(input.startedAt),
        exercises: {
          create: input.exercises.map((item, position) => ({
            position,
            exerciseId: item.exerciseId,
            plannedSets: item.plannedSets,
            targetReps: item.targetReps,
            targetLoadKg: item.targetLoadKg,
            sets: { create: item.sets.map((set) => ({ ...set })) },
          })),
        },
      },
    });
    return "ok";
  });
}

export async function addMeasurement(
  prisma: PrismaClient,
  userId: string,
  input: MeasurementInput,
): Promise<SaveResult> {
  if (await prisma.measurement.findUnique({ where: { id: input.id } })) return "conflict";
  await prisma.measurement.create({
    data: {
      id: input.id,
      userId,
      type: input.type,
      date: new Date(`${input.date}T00:00:00.000Z`),
      value: input.value,
    },
  });
  return "ok";
}

/**
 * Apaga um treino do usuário e as decisões de carga ligadas a ele. As sessões já feitas
 * continuam no histórico: cada uma guarda o nome do treino.
 */
export async function deleteWorkout(
  prisma: PrismaClient,
  userId: string,
  workoutId: string,
): Promise<SaveResult> {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.workout.deleteMany({ where: { id: workoutId, userId } });
    if (count === 0) return "not_found";
    await tx.loadDecision.deleteMany({ where: { userId, workoutId } });
    return "ok";
  });
}

/** Apaga uma sessão do usuário, com exercícios e séries. */
export async function deleteRun(
  prisma: PrismaClient,
  userId: string,
  runId: string,
): Promise<SaveResult> {
  const { count } = await prisma.workoutRun.deleteMany({ where: { id: runId, userId } });
  return count === 0 ? "not_found" : "ok";
}

export async function deleteMeasurement(
  prisma: PrismaClient,
  userId: string,
  measurementId: string,
): Promise<SaveResult> {
  const { count } = await prisma.measurement.deleteMany({ where: { id: measurementId, userId } });
  return count === 0 ? "not_found" : "ok";
}

/** Grava a anotação do exercício; texto vazio apaga. */
export async function saveNote(
  prisma: PrismaClient,
  userId: string,
  { exerciseId, text }: NoteInput,
): Promise<SaveResult> {
  if (text === "") {
    await prisma.exerciseNote.deleteMany({ where: { userId, exerciseId } });
    return "ok";
  }
  await prisma.exerciseNote.upsert({
    where: { userId_exerciseId: { userId, exerciseId } },
    create: { userId, exerciseId, text },
    update: { text },
  });
  return "ok";
}

/**
 * Registra a decisão sobre a sugestão de carga. Com loadKg, a meta do exercício no treino
 * passa a ser essa carga (aceitar ou ajustar); com null, é uma recusa.
 */
export async function decideLoad(
  prisma: PrismaClient,
  userId: string,
  input: DecisionInput,
): Promise<SaveResult> {
  return prisma.$transaction(async (tx) => {
    const workout = await tx.workout.findFirst({ where: { id: input.workoutId, userId } });
    if (!workout) return "not_found";

    if (input.loadKg !== null) {
      await tx.workoutExercise.updateMany({
        where: { workoutId: input.workoutId, exerciseId: input.exerciseId },
        data: { targetLoadKg: input.loadKg },
      });
    }
    const decidedAt = new Date(input.at);
    await tx.loadDecision.upsert({
      where: {
        userId_workoutId_exerciseId: {
          userId,
          workoutId: input.workoutId,
          exerciseId: input.exerciseId,
        },
      },
      create: { userId, workoutId: input.workoutId, exerciseId: input.exerciseId, decidedAt },
      update: { decidedAt },
    });
    return "ok";
  });
}
