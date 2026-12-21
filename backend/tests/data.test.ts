import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { UserData } from "@gymeasy/shared";
import { Client, createTestApp } from "./helpers.js";

let ctx: Awaited<ReturnType<typeof createTestApp>>;
let ana: Client;

beforeEach(async () => {
  ctx = await createTestApp();
  ana = new Client(ctx.app);
  await ana.register("Ana", "ana@exemplo.com");
});
afterEach(async () => {
  await ctx.close();
});

async function dataOf(client: Client): Promise<UserData> {
  const response = await client.request("GET", "/api/data");
  expect(response.status).toBe(200);
  return (await response.json()) as UserData;
}

const workoutBody = {
  name: "Treino A",
  muscleGroup: "Peito",
  exercises: [
    { exerciseId: "supino", plannedSets: 3, targetReps: 10, targetLoadKg: 40 },
    { exerciseId: "crucifixo", plannedSets: 3, targetReps: 12, targetLoadKg: 10 },
  ],
};

function runBody(workoutId: string, startedAt = "2026-12-01T10:00:00.000Z") {
  return {
    id: randomUUID(),
    workoutId,
    workoutName: "Treino A",
    startedAt,
    exercises: [
      {
        exerciseId: "supino",
        plannedSets: 3,
        targetReps: 10,
        targetLoadKg: 40,
        sets: [
          { setNumber: 1, reps: 10, loadKg: 40 },
          { setNumber: 2, reps: 10, loadKg: 40 },
          { setNumber: 3, reps: 9, loadKg: 40 },
        ],
      },
    ],
  };
}

describe("dados do usuário", () => {
  it("começa vazio", async () => {
    expect(await dataOf(ana)).toEqual({
      workouts: [],
      runs: [],
      measurements: [],
      decidedAt: {},
      notes: {},
    });
  });

  it("cria e edita um treino mantendo a ordem dos exercícios", async () => {
    const id = randomUUID();
    expect((await ana.request("PUT", `/api/workouts/${id}`, workoutBody)).status).toBe(204);
    const reordered = {
      ...workoutBody,
      name: "Treino A+",
      exercises: workoutBody.exercises.toReversed(),
    };
    expect((await ana.request("PUT", `/api/workouts/${id}`, reordered)).status).toBe(204);

    const { workouts } = await dataOf(ana);
    expect(workouts).toEqual([{ id, ...reordered }]);
  });

  it("recusa treino com valores fora das regras", async () => {
    const response = await ana.request("PUT", `/api/workouts/${randomUUID()}`, {
      ...workoutBody,
      exercises: [{ exerciseId: "supino", plannedSets: 3, targetReps: 10, targetLoadKg: 900 }],
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "carga deve estar entre 0 e 500 kg" });

    const unknown = await ana.request("PUT", `/api/workouts/${randomUUID()}`, {
      ...workoutBody,
      exercises: [{ exerciseId: "voador", plannedSets: 3, targetReps: 10, targetLoadKg: 10 }],
    });
    expect(unknown.status).toBe(400);
  });

  it("grava sessões com séries e devolve no histórico", async () => {
    const workoutId = randomUUID();
    await ana.request("PUT", `/api/workouts/${workoutId}`, workoutBody);
    const run = runBody(workoutId);
    expect((await ana.request("POST", "/api/runs", run)).status).toBe(201);
    expect((await ana.request("POST", "/api/runs", run)).status).toBe(409);

    const { runs } = await dataOf(ana);
    expect(runs).toEqual([run]);
  });

  it("recusa série fora do planejado", async () => {
    const workoutId = randomUUID();
    await ana.request("PUT", `/api/workouts/${workoutId}`, workoutBody);
    const run = runBody(workoutId);
    const bad = {
      ...run,
      exercises: [{ ...run.exercises[0], sets: [{ setNumber: 4, reps: 10, loadKg: 40 }] }],
    };
    expect((await ana.request("POST", "/api/runs", bad)).status).toBe(400);
  });

  it("grava medidas e recusa valores fora da faixa ou datas futuras", async () => {
    const entry = { id: randomUUID(), type: "body_weight", date: "2026-11-30", value: 81.5 };
    expect((await ana.request("POST", "/api/measurements", entry)).status).toBe(201);
    expect(
      (await ana.request("POST", "/api/measurements", { ...entry, id: randomUUID(), value: 5 }))
        .status,
    ).toBe(400);
    expect(
      (
        await ana.request("POST", "/api/measurements", {
          ...entry,
          id: randomUUID(),
          date: "2999-01-01",
        })
      ).status,
    ).toBe(400);

    expect((await dataOf(ana)).measurements).toEqual([entry]);
  });

  it("aceitar a sugestão muda a meta do treino; recusar só registra a decisão", async () => {
    const workoutId = randomUUID();
    await ana.request("PUT", `/api/workouts/${workoutId}`, workoutBody);

    const accept = {
      workoutId,
      exerciseId: "supino",
      loadKg: 42.5,
      at: "2026-12-02T10:00:00.000Z",
    };
    expect((await ana.request("POST", "/api/decisions", accept)).status).toBe(204);
    let data = await dataOf(ana);
    expect(data.workouts[0]?.exercises[0]?.targetLoadKg).toBe(42.5);
    expect(data.decidedAt[`${workoutId}:supino`]).toBe("2026-12-02T10:00:00.000Z");

    const refuse = {
      workoutId,
      exerciseId: "supino",
      loadKg: null,
      at: "2026-12-05T10:00:00.000Z",
    };
    expect((await ana.request("POST", "/api/decisions", refuse)).status).toBe(204);
    data = await dataOf(ana);
    expect(data.workouts[0]?.exercises[0]?.targetLoadKg).toBe(42.5);
    expect(data.decidedAt[`${workoutId}:supino`]).toBe("2026-12-05T10:00:00.000Z");
  });
});

describe("isolamento entre usuários", () => {
  it("um usuário não vê nem altera os dados do outro", async () => {
    const workoutId = randomUUID();
    await ana.request("PUT", `/api/workouts/${workoutId}`, workoutBody);
    await ana.request("POST", "/api/runs", runBody(workoutId));

    const bia = new Client(ctx.app);
    await bia.register("Bia", "bia@exemplo.com", undefined, await ana.invite());
    expect(await dataOf(bia)).toEqual({
      workouts: [],
      runs: [],
      measurements: [],
      decidedAt: {},
      notes: {},
    });

    const hijack = await bia.request("PUT", `/api/workouts/${workoutId}`, {
      ...workoutBody,
      name: "Roubado",
    });
    expect(hijack.status).toBe(404);
    expect((await bia.request("POST", "/api/runs", runBody(workoutId))).status).toBe(404);
    expect(
      (
        await bia.request("POST", "/api/decisions", {
          workoutId,
          exerciseId: "supino",
          loadKg: 100,
          at: "2026-12-02T10:00:00.000Z",
        })
      ).status,
    ).toBe(404);

    const { workouts } = await dataOf(ana);
    expect(workouts[0]?.name).toBe("Treino A");
    expect(workouts[0]?.exercises[0]?.targetLoadKg).toBe(40);
  });
});

describe("exclusão", () => {
  it("apaga um treino e suas decisões, mas mantém as sessões no histórico", async () => {
    const workoutId = randomUUID();
    await ana.request("PUT", `/api/workouts/${workoutId}`, workoutBody);
    const run = runBody(workoutId);
    await ana.request("POST", "/api/runs", run);
    await ana.request("POST", "/api/decisions", {
      workoutId,
      exerciseId: "supino",
      loadKg: null,
      at: "2026-12-02T10:00:00.000Z",
    });

    expect((await ana.request("DELETE", `/api/workouts/${workoutId}`)).status).toBe(204);
    expect((await ana.request("DELETE", `/api/workouts/${workoutId}`)).status).toBe(404);

    const data = await dataOf(ana);
    expect(data.workouts).toEqual([]);
    expect(data.decidedAt).toEqual({});
    expect(data.runs).toEqual([run]);
  });

  it("apaga uma sessão com suas séries", async () => {
    const workoutId = randomUUID();
    await ana.request("PUT", `/api/workouts/${workoutId}`, workoutBody);
    const run = runBody(workoutId);
    await ana.request("POST", "/api/runs", run);

    expect((await ana.request("DELETE", `/api/runs/${run.id}`)).status).toBe(204);
    expect((await dataOf(ana)).runs).toEqual([]);
    expect(await ctx.prisma.runSet.count()).toBe(0);
    expect((await ana.request("DELETE", `/api/runs/${run.id}`)).status).toBe(404);
  });

  it("apaga uma medida", async () => {
    const entry = { id: randomUUID(), type: "waist", date: "2026-11-30", value: 85 };
    await ana.request("POST", "/api/measurements", entry);

    expect((await ana.request("DELETE", `/api/measurements/${entry.id}`)).status).toBe(204);
    expect((await dataOf(ana)).measurements).toEqual([]);
  });

  it("recusa id inválido", async () => {
    expect((await ana.request("DELETE", "/api/runs/nao-e-uuid")).status).toBe(400);
  });

  it("um usuário não apaga os dados do outro", async () => {
    const workoutId = randomUUID();
    await ana.request("PUT", `/api/workouts/${workoutId}`, workoutBody);
    const run = runBody(workoutId);
    await ana.request("POST", "/api/runs", run);
    const entry = { id: randomUUID(), type: "waist", date: "2026-11-30", value: 85 };
    await ana.request("POST", "/api/measurements", entry);

    const bia = new Client(ctx.app);
    await bia.register("Bia", "bia@exemplo.com", undefined, await ana.invite());
    expect((await bia.request("DELETE", `/api/workouts/${workoutId}`)).status).toBe(404);
    expect((await bia.request("DELETE", `/api/runs/${run.id}`)).status).toBe(404);
    expect((await bia.request("DELETE", `/api/measurements/${entry.id}`)).status).toBe(404);

    const data = await dataOf(ana);
    expect(data.workouts).toHaveLength(1);
    expect(data.runs).toHaveLength(1);
    expect(data.measurements).toHaveLength(1);
  });
});

describe("anotações por exercício", () => {
  const save = (client: Client, exerciseId: string, text: unknown) =>
    client.request("PUT", `/api/notes/${exerciseId}`, { text });

  it("grava, troca e apaga com texto vazio", async () => {
    expect((await save(ana, "supino", "  banco no furo 3 ")).status).toBe(204);
    expect((await dataOf(ana)).notes).toEqual({ supino: "banco no furo 3" });
    await save(ana, "supino", "furo 4");
    await save(ana, "remada", "pegada aberta");
    expect((await dataOf(ana)).notes).toEqual({ supino: "furo 4", remada: "pegada aberta" });
    expect((await save(ana, "supino", " ")).status).toBe(204);
    expect((await save(ana, "supino", "")).status).toBe(204);
    expect((await dataOf(ana)).notes).toEqual({ remada: "pegada aberta" });
  });

  it("recusa exercício desconhecido, texto longo e quem não entrou", async () => {
    expect((await save(ana, "voador", "x")).status).toBe(400);
    expect((await save(ana, "supino", "x".repeat(201))).status).toBe(400);
    expect((await save(ana, "supino", 5)).status).toBe(400);
    expect((await save(new Client(ctx.app), "supino", "x")).status).toBe(401);
  });

  it("cada pessoa só vê as suas, e elas saem junto com a conta", async () => {
    await save(ana, "supino", "da Ana");
    const bia = new Client(ctx.app);
    await bia.register("Bia", "bia@exemplo.com", "senha-forte-123", await ana.invite());
    await save(bia, "supino", "da Bia");
    expect((await dataOf(ana)).notes).toEqual({ supino: "da Ana" });
    expect((await dataOf(bia)).notes).toEqual({ supino: "da Bia" });
    await bia.request("DELETE", "/api/auth/me", { password: "senha-forte-123" });
    expect(await ctx.prisma.exerciseNote.count()).toBe(1);
  });
});
