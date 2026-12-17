import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Client, createTestApp } from "./helpers.js";

let ctx: Awaited<ReturnType<typeof createTestApp>>;
let admin: Client;

beforeEach(async () => {
  ctx = await createTestApp();
  admin = new Client(ctx.app);
  await admin.register("Daniel", "daniel@exemplo.com");
});
afterEach(async () => {
  await ctx.close();
});

const PASSWORD = "senha-forte-123";

function registerBody(email: string, invite?: string) {
  return { name: "Bia", email, password: PASSWORD, ...(invite ? { invite } : {}) };
}

async function json<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

describe("convites", () => {
  it("a primeira conta vira administradora; sem convite não há segunda", async () => {
    const me = await json<{ isAdmin: boolean }>(await admin.request("GET", "/api/auth/me"));
    expect(me.isAdmin).toBe(true);

    const response = await new Client(ctx.app).request(
      "POST",
      "/api/auth/register",
      registerBody("bia@exemplo.com"),
    );
    expect(response.status).toBe(403);
    expect(await ctx.prisma.user.count()).toBe(1);
  });

  it("cadastra com convite válido, uma vez só", async () => {
    const token = await admin.invite();
    const bia = new Client(ctx.app);
    const created = await bia.request(
      "POST",
      "/api/auth/register",
      registerBody("bia@exemplo.com", token),
    );
    expect(created.status).toBe(201);
    expect(await json<{ isAdmin: boolean }>(created)).toMatchObject({ isAdmin: false });

    const reused = await new Client(ctx.app).request(
      "POST",
      "/api/auth/register",
      registerBody("caio@exemplo.com", token),
    );
    expect(reused.status).toBe(403);
  });

  it("recusa convite vencido e não revela e-mails sem convite", async () => {
    const token = await admin.invite();
    await ctx.prisma.invite.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await new Client(ctx.app).request(
      "POST",
      "/api/auth/register",
      registerBody("bia@exemplo.com", token),
    );
    expect(expired.status).toBe(403);

    // E-mail já cadastrado, sem convite: a resposta é a mesma de qualquer outro e-mail.
    const probe = await new Client(ctx.app).request(
      "POST",
      "/api/auth/register",
      registerBody("daniel@exemplo.com"),
    );
    expect(probe.status).toBe(403);
  });

  it("e-mail repetido não gasta o convite", async () => {
    const token = await admin.invite();
    const taken = await new Client(ctx.app).request(
      "POST",
      "/api/auth/register",
      registerBody("daniel@exemplo.com", token),
    );
    expect(taken.status).toBe(409);
    const ok = await new Client(ctx.app).request(
      "POST",
      "/api/auth/register",
      registerBody("bia@exemplo.com", token),
    );
    expect(ok.status).toBe(201);
  });

  it("guarda só o hash do convite", async () => {
    const token = await admin.invite();
    const stored = await ctx.prisma.invite.findFirstOrThrow();
    expect(stored.tokenHash).not.toContain(token);
  });

  it("lista membros e convites pendentes, e cancela convite", async () => {
    await admin.invite();
    const family = await json<{
      members: { email: string; isAdmin: boolean }[];
      invites: { id: string }[];
    }>(await admin.request("GET", "/api/family"));
    expect(family.members).toEqual([
      expect.objectContaining({ email: "daniel@exemplo.com", isAdmin: true }),
    ]);
    expect(family.invites).toHaveLength(1);

    const id = family.invites[0]?.id ?? "";
    expect((await admin.request("DELETE", `/api/family/invites/${id}`)).status).toBe(204);
    const after = await json<{ invites: unknown[] }>(await admin.request("GET", "/api/family"));
    expect(after.invites).toHaveLength(0);
  });

  it("só o administrador mexe na família", async () => {
    const bia = new Client(ctx.app);
    await bia.register("Bia", "bia@exemplo.com", PASSWORD, await admin.invite());
    expect((await bia.request("GET", "/api/family")).status).toBe(403);
    expect((await bia.request("POST", "/api/family/invites")).status).toBe(403);
  });

  it("ao excluir a conta do administrador, o membro mais antigo assume", async () => {
    const bia = new Client(ctx.app);
    await bia.register("Bia", "bia@exemplo.com", PASSWORD, await admin.invite());
    await admin.request("DELETE", "/api/auth/me", { password: PASSWORD });
    const me = await json<{ isAdmin: boolean }>(await bia.request("GET", "/api/auth/me"));
    expect(me.isAdmin).toBe(true);
  });
});

describe("nova senha pelo administrador", () => {
  async function inviteBia() {
    const bia = new Client(ctx.app);
    await bia.register("Bia", "bia@exemplo.com", PASSWORD, await admin.invite());
    const family = await json<{ members: { id: string; email: string }[] }>(
      await admin.request("GET", "/api/family"),
    );
    const id = family.members.find((member) => member.email === "bia@exemplo.com")?.id ?? "";
    return { bia, id };
  }

  async function resetLink(memberId: string) {
    const response = await admin.request("POST", `/api/family/members/${memberId}/reset`);
    expect(response.status).toBe(201);
    return (await json<{ token: string }>(response)).token;
  }

  it("o link define a nova senha, entra e derruba as outras sessões", async () => {
    const { bia, id } = await inviteBia();
    const token = await resetLink(id);

    const phone = new Client(ctx.app);
    const reset = await phone.request("POST", "/api/auth/reset", {
      token,
      newPassword: "nova-senha-456",
    });
    expect(reset.status).toBe(200);
    expect(await json<{ email: string }>(reset)).toMatchObject({ email: "bia@exemplo.com" });
    expect((await phone.request("GET", "/api/auth/me")).status).toBe(200);

    // A sessão antiga da Bia, em outro aparelho, caiu.
    expect((await bia.request("GET", "/api/auth/me")).status).toBe(401);

    const login = await new Client(ctx.app).request("POST", "/api/auth/login", {
      email: "bia@exemplo.com",
      password: "nova-senha-456",
    });
    expect(login.status).toBe(200);
  });

  it("o link vale uma vez e vence em 1 hora", async () => {
    const { id } = await inviteBia();
    const token = await resetLink(id);
    const body = { token, newPassword: "nova-senha-456" };
    expect((await new Client(ctx.app).request("POST", "/api/auth/reset", body)).status).toBe(200);
    expect((await new Client(ctx.app).request("POST", "/api/auth/reset", body)).status).toBe(400);

    const late = await resetLink(id);
    const row = await ctx.prisma.passwordReset.findFirstOrThrow({ where: { usedAt: null } });
    expect(row.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(60 * 60 * 1000);
    await ctx.prisma.passwordReset.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } });
    const expired = await new Client(ctx.app).request("POST", "/api/auth/reset", {
      token: late,
      newPassword: "outra-senha-789",
    });
    expect(expired.status).toBe(400);
  });

  it("um link novo anula o anterior", async () => {
    const { id } = await inviteBia();
    const first = await resetLink(id);
    await resetLink(id);
    const response = await new Client(ctx.app).request("POST", "/api/auth/reset", {
      token: first,
      newPassword: "nova-senha-456",
    });
    expect(response.status).toBe(400);
  });

  it("recusa membro desconhecido", async () => {
    const response = await admin.request(
      "POST",
      "/api/family/members/00000000-0000-0000-0000-000000000000/reset",
    );
    expect(response.status).toBe(404);
  });
});

describe("sessões", () => {
  it("trocar a senha derruba os outros aparelhos e mantém este", async () => {
    const other = new Client(ctx.app);
    await other.request("POST", "/api/auth/login", {
      email: "daniel@exemplo.com",
      password: PASSWORD,
    });
    expect((await other.request("GET", "/api/auth/me")).status).toBe(200);

    const change = await admin.request("PUT", "/api/auth/password", {
      currentPassword: PASSWORD,
      newPassword: "nova-senha-456",
    });
    expect(change.status).toBe(204);
    expect((await admin.request("GET", "/api/auth/me")).status).toBe(200);
    expect((await other.request("GET", "/api/data")).status).toBe(401);
  });
});
