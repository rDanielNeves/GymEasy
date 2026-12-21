import {
  isKnownExercise,
  NOTE_MAX_LENGTH,
  validateLoadKg,
  validateMeasurement,
  validateReps,
  validateSetCount,
} from "@gymeasy/shared";
import { z } from "zod";

/** Aplica uma regra de @gymeasy/shared, que devolve a mensagem de erro ou null. */
function rule(check: (value: number) => string | null) {
  return z.number().superRefine((value, ctx) => {
    const message = check(value);
    if (message) ctx.addIssue({ code: "custom", message });
  });
}

const reps = rule(validateReps);
const loadKg = rule(validateLoadKg);
const setCount = rule(validateSetCount);
const exerciseId = z.string().refine(isKnownExercise, { error: "exercício desconhecido" });
const isoDateTime = z.iso.datetime({ offset: true, error: "data e hora inválidas" });

const personName = z.string().trim().min(1, "informe seu nome").max(80, "nome muito longo");
const newPassword = z
  .string()
  .min(8, "a senha deve ter pelo menos 8 caracteres")
  .max(200, "senha muito longa");

export const registerSchema = z.object({
  name: personName,
  email: z.string().trim().toLowerCase().max(200).pipe(z.email("e-mail inválido")),
  password: newPassword,
  /** Código do convite. Só a primeira conta do app dispensa convite. */
  invite: z.string().max(200).optional(),
});

/** Nova senha a partir de um link gerado pelo administrador. */
export const resetSchema = z.object({
  token: z.string().max(200),
  newPassword,
});

export const profileSchema = z.object({ name: personName });

export const passwordChangeSchema = z.object({
  currentPassword: z.string(),
  newPassword,
});

/** Excluir a conta pede a senha, para um clique acidental ou sessão esquecida não apagar tudo. */
export const deleteAccountSchema = z.object({ password: z.string() });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase(),
  password: z.string(),
});

export const workoutSchema = z.object({
  name: z.string().trim().min(1, "informe o nome do treino").max(80, "nome muito longo"),
  muscleGroup: z.string().trim().min(1).max(40),
  exercises: z
    .array(
      z.object({
        exerciseId,
        plannedSets: setCount,
        targetReps: reps,
        targetLoadKg: loadKg,
      }),
    )
    .max(30, "no máximo 30 exercícios por treino"),
});

export const runSchema = z.object({
  id: z.uuid(),
  workoutId: z.uuid(),
  workoutName: z.string().trim().min(1).max(80),
  startedAt: isoDateTime,
  exercises: z
    .array(
      z
        .object({
          exerciseId,
          plannedSets: setCount,
          targetReps: reps,
          targetLoadKg: loadKg,
          sets: z.array(z.object({ setNumber: z.int(), reps, loadKg })).max(20),
        })
        .superRefine((item, ctx) => {
          const seen = new Set<number>();
          for (const set of item.sets) {
            if (set.setNumber < 1 || set.setNumber > item.plannedSets) {
              ctx.addIssue({ code: "custom", message: "número de série fora do planejado" });
            }
            if (seen.has(set.setNumber)) {
              ctx.addIssue({ code: "custom", message: "série duplicada" });
            }
            seen.add(set.setNumber);
          }
        }),
    )
    .max(30),
});

const DAY_MS = 86_400_000;

export const measurementSchema = z
  .object({
    id: z.uuid(),
    type: z.enum(["body_weight", "waist", "arm"]),
    date: z.iso.date("data inválida"),
    value: z.number(),
  })
  .superRefine((entry, ctx) => {
    const message = validateMeasurement(entry.type, entry.value);
    if (message) ctx.addIssue({ code: "custom", message, path: ["value"] });
    // Tolerância de um dia para fusos horários à frente do servidor.
    const tomorrow = new Date(Date.now() + DAY_MS).toISOString().slice(0, 10);
    if (entry.date > tomorrow) {
      ctx.addIssue({ code: "custom", message: "a data não pode ser futura", path: ["date"] });
    }
  });

export const decisionSchema = z.object({
  workoutId: z.uuid(),
  exerciseId,
  loadKg: loadKg.nullable(),
  at: isoDateTime,
});

export const noteSchema = z.object({
  exerciseId,
  /** Vazio apaga a anotação. */
  text: z.string().trim().max(NOTE_MAX_LENGTH, "anotação muito longa"),
});

export type WorkoutInput = z.infer<typeof workoutSchema>;
export type RunInput = z.infer<typeof runSchema>;
export type MeasurementInput = z.infer<typeof measurementSchema>;
export type DecisionInput = z.infer<typeof decisionSchema>;
export type NoteInput = z.infer<typeof noteSchema>;
