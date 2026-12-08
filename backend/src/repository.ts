import { decisionKey, type UserData } from "@gymeasy/shared";
import type { PrismaClient } from "./generated/prisma/client.js";
import type { DecisionInput, MeasurementInput, RunInput, WorkoutInput } from "./schemas.js";

// Acesso a dados. Toda operação recebe o userId da sessão e só toca dados desse usuário.

export type SaveResult = "ok" | "not_found" | "conflict";

export async function loadUserData(prisma: PrismaClient, userId: string): Promise<UserData> {
  const [workouts, runs, measurements, decisions] = await Promise.all([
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
