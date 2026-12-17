import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Client, createTestApp } from "./helpers.js";

let ctx: Awaited<ReturnType<typeof createTestApp>>;
let client: Client;

beforeEach(async () => {
  ctx = await createTestApp();
  client = new Client(ctx.app);
});
afterEach(async () => {
  await ctx.close();
});

describe("contas", () => {
  it("cadastra, mantém a sessão e devolve o perfil", async () => {
    const response = await client.register("Ana", "Ana@Exemplo.com ");
    expect(await response.json()).toMatchObject({ name: "Ana", email: "ana@exemplo.com" });

    const me = await client.request("GET", "/api/auth/me");
    expect(me.status).toBe(200);
    expect(await me.json()).toMatchObject({ email: "ana@exemplo.com" });
  });

  it("não guarda a senha em texto", async () => {
    await client.register("Ana", "ana@exemplo.com", "senha-forte-123");
    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { email: "ana@exemplo.com" } });
    expect(user.passwordHash).not.toContain("senha-forte-123");
    expect(user.passwordHash.startsWith("scrypt$")).toBe(true);
  });

  it("recusa e-mail repetido", async () => {
    await client.register("Ana", "ana@exemplo.com");
    const again = await new Client(ctx.app).request("POST", "/api/auth/register", {
      name: "Outra",
      email: "ANA@exemplo.com",
      password: "outra-senha-123",
      invite: await client.invite(),
    });
    expect(again.status).toBe(409);
  });

  it("recusa senha curta e e-mail inválido", async () => {
    const short = await client.request("POST", "/api/auth/register", {
      name: "Ana",
      email: "ana@exemplo.com",
      password: "123",
    });
    expect(short.status).toBe(400);
    expect(await short.json()).toMatchObject({
      error: "a senha deve ter pelo menos 8 caracteres",
    });

    const badEmail = await client.request("POST", "/api/auth/register", {
      name: "Ana",
      email: "nao-e-email",
      password: "senha-forte-123",
    });
    expect(badEmail.status).toBe(400);
  });

  it("faz login com a senha certa e recusa a errada", async () => {
    await client.register("Ana", "ana@exemplo.com", "senha-forte-123");
    await client.request("POST", "/api/auth/logout");
    expect((await client.request("GET", "/api/auth/me")).status).toBe(401);

    const wrong = await client.request("POST", "/api/auth/login", {
      email: "ana@exemplo.com",
      password: "errada-123",
    });
    expect(wrong.status).toBe(401);
    const unknown = await client.request("POST", "/api/auth/login", {
      email: "ninguem@exemplo.com",
      password: "senha-forte-123",
    });
    expect(unknown.status).toBe(401);

    const ok = await client.request("POST", "/api/auth/login", {
      email: "ANA@exemplo.com",
      password: "senha-forte-123",
    });
    expect(ok.status).toBe(200);
    expect((await client.request("GET", "/api/auth/me")).status).toBe(200);
  });

  it("exige sessão válida para os dados", async () => {
    expect((await client.request("GET", "/api/data")).status).toBe(401);
    const forged = await ctx.app.request("/api/data", {
      headers: { cookie: "gymeasy_session=token.falso.assinatura" },
    });
    expect(forged.status).toBe(401);
  });
});
