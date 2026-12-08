import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Client, createTestApp } from "./helpers.js";

let ctx: Awaited<ReturnType<typeof createTestApp>>;
let ana: Client;

beforeEach(async () => {
  ctx = await createTestApp();
  ana = new Client(ctx.app);
  await ana.register("Ana", "ana@exemplo.com", "senha-forte-123");
});
afterEach(async () => {
  await ctx.close();
});

describe("minha conta", () => {
  it("as rotas da conta exigem sessão", async () => {
    const anon = new Client(ctx.app);
    expect((await anon.request("PATCH", "/api/auth/me", { name: "X" })).status).toBe(401);
    expect(
      (
        await anon.request("PUT", "/api/auth/password", {
          currentPassword: "a",
          newPassword: "nova-senha-123",
        })
      ).status,
    ).toBe(401);
    expect((await anon.request("DELETE", "/api/auth/me", { password: "a" })).status).toBe(401);
  });

  it("troca o nome e devolve o perfil atualizado", async () => {
    const response = await ana.request("PATCH", "/api/auth/me", { name: "  Ana Paula " });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ name: "Ana Paula", email: "ana@exemplo.com" });

    expect((await ana.request("PATCH", "/api/auth/me", { name: "   " })).status).toBe(400);
  });

  it("troca a senha só com a senha atual certa", async () => {
    const wrong = await ana.request("PUT", "/api/auth/password", {
      currentPassword: "errada-123",
      newPassword: "nova-senha-123",
    });
    expect(wrong.status).toBe(400);
    expect(await wrong.json()).toMatchObject({ error: "senha atual incorreta" });

    const short = await ana.request("PUT", "/api/auth/password", {
      currentPassword: "senha-forte-123",
      newPassword: "123",
    });
    expect(short.status).toBe(400);

    const ok = await ana.request("PUT", "/api/auth/password", {
      currentPassword: "senha-forte-123",
      newPassword: "nova-senha-123",
    });
    expect(ok.status).toBe(204);

    const other = new Client(ctx.app);
    const old = await other.request("POST", "/api/auth/login", {
      email: "ana@exemplo.com",
      password: "senha-forte-123",
    });
    expect(old.status).toBe(401);
    const fresh = await other.request("POST", "/api/auth/login", {
      email: "ana@exemplo.com",
      password: "nova-senha-123",
    });
    expect(fresh.status).toBe(200);
  });

  it("exclui a conta e todos os dados, pedindo a senha", async () => {
    const workoutId = randomUUID();
    await ana.request("PUT", `/api/workouts/${workoutId}`, {
      name: "Treino A",
      muscleGroup: "Peito",
      exercises: [{ exerciseId: "supino", plannedSets: 3, targetReps: 10, targetLoadKg: 40 }],
    });
    await ana.request("POST", "/api/measurements", {
      id: randomUUID(),
      type: "body_weight",
      date: "2026-11-30",
      value: 80,
    });

    const wrong = await ana.request("DELETE", "/api/auth/me", { password: "errada-123" });
    expect(wrong.status).toBe(400);
    expect((await ana.request("GET", "/api/auth/me")).status).toBe(200);

    const ok = await ana.request("DELETE", "/api/auth/me", { password: "senha-forte-123" });
    expect(ok.status).toBe(204);
    expect((await ana.request("GET", "/api/auth/me")).status).toBe(401);

    expect(await ctx.prisma.user.count()).toBe(0);
    expect(await ctx.prisma.workout.count()).toBe(0);
    expect(await ctx.prisma.measurement.count()).toBe(0);

    // O e-mail fica livre para um novo cadastro.
    await new Client(ctx.app).register("Ana", "ana@exemplo.com");
  });
});
