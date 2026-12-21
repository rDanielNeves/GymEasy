import type { FamilyOverview, OneTimeCode, UserProfile } from "@gymeasy/shared";
import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { sign, verify } from "hono/jwt";
import type { z } from "zod";
import { Prisma, type PrismaClient } from "./generated/prisma/client.js";
import { DUMMY_HASH, hashPassword, verifyPassword } from "./password.js";
import {
  addMeasurement,
  decideLoad,
  deleteMeasurement,
  deleteRun,
  deleteWorkout,
  loadUserData,
  saveNote,
  saveRun,
  saveWorkout,
  type SaveResult,
} from "./repository.js";
import {
  decisionSchema,
  deleteAccountSchema,
  loginSchema,
  measurementSchema,
  noteSchema,
  passwordChangeSchema,
  profileSchema,
  registerSchema,
  resetSchema,
  runSchema,
  workoutSchema,
} from "./schemas.js";
import { hashToken, INVITE_DAYS, newToken, RESET_MINUTES } from "./tokens.js";

export const SESSION_COOKIE = "gymeasy_session";
const SESSION_DAYS = 30;
const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60;

export interface AppOptions {
  readonly prisma: PrismaClient;
  readonly jwtSecret: string;
  /** Cookie só por HTTPS. Ligado em produção. */
  readonly secureCookies: boolean;
}

type Env = { Variables: { userId: string; isAdmin: boolean } };

/** Convite ou link de nova senha usado, vencido ou inexistente. */
class InvalidCodeError extends Error {}

async function parseBody<T extends z.ZodType>(
  c: Context,
  schema: T,
  /** Campos que vêm do endereço, e não do corpo. */
  fromPath: Record<string, unknown> = {},
): Promise<{ ok: true; data: z.infer<T> } | { ok: false; response: Response }> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return { ok: false, response: c.json({ error: "corpo da requisição inválido" }, 400) };
  }
  if (typeof body === "object" && body !== null) body = { ...body, ...fromPath };
  const result = schema.safeParse(body);
  if (!result.success) {
    const messages = result.error.issues.map((issue) => issue.message);
    return { ok: false, response: c.json({ error: messages[0], messages }, 400) };
  }
  return { ok: true, data: result.data };
}

function isUniqueViolation(error: unknown): boolean {
  // P2002 é o código do Prisma; 23505 é o do Postgres, repassado por alguns adaptadores.
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2002" || error.code === "23505")
  );
}

function saveResponse(c: Context, result: SaveResult, created: boolean): Response {
  if (result === "not_found") return c.json({ error: "treino não encontrado" }, 404);
  if (result === "conflict") return c.json({ error: "registro já existe" }, 409);
  return c.body(null, created ? 201 : 204);
}

const UUID = /^[0-9a-f-]{36}$/i;

/** Rotas sem sessão. As demais, inclusive as de /auth/me e /auth/password, exigem login. */
const PUBLIC_PATHS = new Set([
  "/api/auth/register",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/reset",
]);

const INVALID_INVITE = "convite inválido ou vencido. Peça um novo convite a quem administra o app.";
const INVALID_RESET = "link inválido ou vencido. Peça um novo link a quem administra o app.";

export function createApp({ prisma, jwtSecret, secureCookies }: AppOptions) {
  const app = new Hono<Env>().basePath("/api");

  /** A sessão leva a versão da senha: trocar a senha invalida as sessões dos outros aparelhos. */
  async function startSession(c: Context, user: { id: string; sessionVersion: number }) {
    const token = await sign(
      {
        sub: user.id,
        ver: user.sessionVersion,
        exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS,
      },
      jwtSecret,
      "HS256",
    );
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "Lax",
      secure: secureCookies,
      path: "/",
      maxAge: SESSION_SECONDS,
    });
  }

  const profile = (user: {
    id: string;
    name: string;
    email: string;
    isAdmin: boolean;
  }): UserProfile => ({
    id: user.id,
    name: user.name,
    email: user.email,
    isAdmin: user.isAdmin,
  });

  // ---- Contas ----

  app.post("/auth/register", async (c) => {
    const parsed = await parseBody(c, registerSchema);
    if (!parsed.ok) return parsed.response;
    const { name, email, password, invite } = parsed.data;
    // Só a primeira conta do app nasce sem convite, e vira a administradora.
    const firstAccount = (await prisma.user.count()) === 0;
    const now = new Date();
    const inviteRow =
      firstAccount || !invite
        ? null
        : await prisma.invite.findFirst({
            where: { tokenHash: hashToken(invite), usedAt: null, expiresAt: { gt: now } },
          });
    // O convite é conferido antes do e-mail: sem convite, ninguém descobre quem tem conta.
    if (!firstAccount && !inviteRow) return c.json({ error: INVALID_INVITE }, 403);

    const taken = c.json({ error: "este e-mail já tem cadastro" }, 409);
    if (await prisma.user.findUnique({ where: { email } })) return taken;
    const passwordHash = await hashPassword(password);
    try {
      const user = await prisma.$transaction(async (tx) => {
        if (inviteRow) {
          // Dois cadastros com o mesmo convite ao mesmo tempo: só um consegue marcá-lo.
          const { count } = await tx.invite.updateMany({
            where: { id: inviteRow.id, usedAt: null },
            data: { usedAt: now },
          });
          if (count === 0) throw new InvalidCodeError();
        }
        return tx.user.create({ data: { name, email, passwordHash, isAdmin: firstAccount } });
      });
      await startSession(c, user);
      return c.json(profile(user), 201);
    } catch (error) {
      if (error instanceof InvalidCodeError) return c.json({ error: INVALID_INVITE }, 403);
      // Dois cadastros simultâneos com o mesmo e-mail: o índice único do banco decide.
      if (isUniqueViolation(error)) return taken;
      throw error;
    }
  });

  app.post("/auth/login", async (c) => {
    const parsed = await parseBody(c, loginSchema);
    if (!parsed.ok) return parsed.response;
    const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    const valid = await verifyPassword(parsed.data.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid) return c.json({ error: "e-mail ou senha incorretos" }, 401);
    await startSession(c, user);
    return c.json(profile(user));
  });

  app.post("/auth/reset", async (c) => {
    const parsed = await parseBody(c, resetSchema);
    if (!parsed.ok) return parsed.response;
    const now = new Date();
    const reset = await prisma.passwordReset.findFirst({
      where: { tokenHash: hashToken(parsed.data.token), usedAt: null, expiresAt: { gt: now } },
    });
    if (!reset) return c.json({ error: INVALID_RESET }, 400);
    const passwordHash = await hashPassword(parsed.data.newPassword);
    try {
      const user = await prisma.$transaction(async (tx) => {
        const { count } = await tx.passwordReset.updateMany({
          where: { id: reset.id, usedAt: null },
          data: { usedAt: now },
        });
        if (count === 0) throw new InvalidCodeError();
        return tx.user.update({
          where: { id: reset.userId },
          data: { passwordHash, sessionVersion: { increment: 1 } },
        });
      });
      await startSession(c, user);
      return c.json(profile(user));
    } catch (error) {
      if (error instanceof InvalidCodeError) return c.json({ error: INVALID_RESET }, 400);
      throw error;
    }
  });

  app.post("/auth/logout", (c) => {
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.body(null, 204);
  });

  // ---- Rotas que exigem sessão ----

  app.use("*", async (c, next) => {
    if (PUBLIC_PATHS.has(c.req.path)) return next();
    const token = getCookie(c as Context, SESSION_COOKIE);
    if (!token) return c.json({ error: "faça login para continuar" }, 401);
    try {
      const payload = await verify(token, jwtSecret, "HS256");
      if (typeof payload.sub !== "string") throw new Error("token sem usuário");
      // Sessões de antes da versão existir valem como versão 0.
      const version = typeof payload.ver === "number" ? payload.ver : 0;
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { sessionVersion: true, isAdmin: true },
      });
      if (user?.sessionVersion !== version) throw new Error("sessão encerrada");
      c.set("userId", payload.sub);
      c.set("isAdmin", user.isAdmin);
    } catch {
      return c.json({ error: "sessão expirada, faça login novamente" }, 401);
    }
    return next();
  });

  app.get("/auth/me", async (c) => {
    const user = await prisma.user.findUnique({ where: { id: c.get("userId") } });
    if (!user) return c.json({ error: "faça login para continuar" }, 401);
    return c.json(profile(user));
  });

  app.patch("/auth/me", async (c) => {
    const parsed = await parseBody(c, profileSchema);
    if (!parsed.ok) return parsed.response;
    const { count } = await prisma.user.updateMany({
      where: { id: c.get("userId") },
      data: { name: parsed.data.name },
    });
    if (count === 0) return c.json({ error: "faça login para continuar" }, 401);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: c.get("userId") } });
    return c.json(profile(user));
  });

  app.put("/auth/password", async (c) => {
    const parsed = await parseBody(c, passwordChangeSchema);
    if (!parsed.ok) return parsed.response;
    const user = await prisma.user.findUnique({ where: { id: c.get("userId") } });
    if (!user) return c.json({ error: "faça login para continuar" }, 401);
    if (!(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
      // 400, e não 401: a sessão continua válida, só a senha atual está errada.
      return c.json({ error: "senha atual incorreta" }, 400);
    }
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hashPassword(parsed.data.newPassword),
        sessionVersion: { increment: 1 },
      },
    });
    // Este aparelho continua logado; os outros saem.
    await startSession(c, updated);
    return c.body(null, 204);
  });

  app.delete("/auth/me", async (c) => {
    const parsed = await parseBody(c, deleteAccountSchema);
    if (!parsed.ok) return parsed.response;
    const user = await prisma.user.findUnique({ where: { id: c.get("userId") } });
    if (!user) return c.json({ error: "faça login para continuar" }, 401);
    if (!(await verifyPassword(parsed.data.password, user.passwordHash))) {
      return c.json({ error: "senha incorreta" }, 400);
    }
    await prisma.$transaction(async (tx) => {
      // Treinos, sessões, medidas, decisões e convites saem junto (ON DELETE CASCADE).
      await tx.user.delete({ where: { id: user.id } });
      if (!user.isAdmin || (await tx.user.count({ where: { isAdmin: true } })) > 0) return;
      // Sem administrador, a conta mais antiga assume, para a família não ficar sem convites.
      const oldest = await tx.user.findFirst({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
      if (oldest) await tx.user.update({ where: { id: oldest.id }, data: { isAdmin: true } });
    });
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.body(null, 204);
  });

  // ---- Família (só o administrador) ----

  const adminOnly = async (c: Context<Env>, next: () => Promise<void>) => {
    if (!c.get("isAdmin"))
      return c.json({ error: "só quem administra o app pode fazer isso" }, 403);
    return next();
  };
  app.use("/family", adminOnly);
  app.use("/family/*", adminOnly);

  app.get("/family", async (c) => {
    const [members, invites] = await Promise.all([
      prisma.user.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] }),
      prisma.invite.findMany({
        where: { usedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: "asc" },
      }),
    ]);
    const overview: FamilyOverview = {
      members: members.map(profile),
      invites: invites.map((invite) => ({
        id: invite.id,
        expiresAt: invite.expiresAt.toISOString(),
      })),
    };
    return c.json(overview);
  });

  app.post("/family/invites", async (c) => {
    const { token, tokenHash } = newToken();
    const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000);
    await prisma.invite.create({ data: { tokenHash, expiresAt, createdById: c.get("userId") } });
    const code: OneTimeCode = { token, expiresAt: expiresAt.toISOString() };
    return c.json(code, 201);
  });

  app.delete("/family/invites/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return c.json({ error: "id inválido" }, 400);
    const { count } = await prisma.invite.deleteMany({ where: { id, usedAt: null } });
    if (count === 0) return c.json({ error: "convite não encontrado" }, 404);
    return c.body(null, 204);
  });

  app.post("/family/members/:id/reset", async (c) => {
    const userId = c.req.param("id");
    if (!UUID.test(userId)) return c.json({ error: "id inválido" }, 400);
    if (!(await prisma.user.findUnique({ where: { id: userId } }))) {
      return c.json({ error: "pessoa não encontrada" }, 404);
    }
    const { token, tokenHash } = newToken();
    const expiresAt = new Date(Date.now() + RESET_MINUTES * 60 * 1000);
    await prisma.$transaction([
      // Só o link mais novo vale.
      prisma.passwordReset.deleteMany({ where: { userId, usedAt: null } }),
      prisma.passwordReset.create({ data: { tokenHash, expiresAt, userId } }),
    ]);
    const code: OneTimeCode = { token, expiresAt: expiresAt.toISOString() };
    return c.json(code, 201);
  });

  app.get("/data", async (c) => c.json(await loadUserData(prisma, c.get("userId"))));

  /** Rota de exclusão: valida o id e responde 204, ou 404 se não for um registro do usuário. */
  function deleteRoute(
    path: string,
    notFound: string,
    remove: (userId: string, id: string) => Promise<SaveResult>,
  ) {
    app.delete(path, async (c) => {
      const id = c.req.param("id") ?? "";
      if (!UUID.test(id)) return c.json({ error: "id inválido" }, 400);
      const result = await remove(c.get("userId"), id);
      if (result === "not_found") return c.json({ error: notFound }, 404);
      return c.body(null, 204);
    });
  }

  deleteRoute("/workouts/:id", "treino não encontrado", (userId, id) =>
    deleteWorkout(prisma, userId, id),
  );
  deleteRoute("/runs/:id", "sessão não encontrada", (userId, id) => deleteRun(prisma, userId, id));
  deleteRoute("/measurements/:id", "medida não encontrada", (userId, id) =>
    deleteMeasurement(prisma, userId, id),
  );

  app.put("/workouts/:id", async (c) => {
    const workoutId = c.req.param("id");
    if (!UUID.test(workoutId)) return c.json({ error: "id inválido" }, 400);
    const parsed = await parseBody(c, workoutSchema);
    if (!parsed.ok) return parsed.response;
    const result = await saveWorkout(prisma, c.get("userId"), workoutId, parsed.data);
    return saveResponse(c, result, false);
  });

  app.post("/runs", async (c) => {
    const parsed = await parseBody(c, runSchema);
    if (!parsed.ok) return parsed.response;
    return saveResponse(c, await saveRun(prisma, c.get("userId"), parsed.data), true);
  });

  app.post("/measurements", async (c) => {
    const parsed = await parseBody(c, measurementSchema);
    if (!parsed.ok) return parsed.response;
    return saveResponse(c, await addMeasurement(prisma, c.get("userId"), parsed.data), true);
  });

  app.post("/decisions", async (c) => {
    const parsed = await parseBody(c, decisionSchema);
    if (!parsed.ok) return parsed.response;
    return saveResponse(c, await decideLoad(prisma, c.get("userId"), parsed.data), false);
  });

  app.put("/notes/:exerciseId", async (c) => {
    const parsed = await parseBody(c, noteSchema, { exerciseId: c.req.param("exerciseId") });
    if (!parsed.ok) return parsed.response;
    return saveResponse(c, await saveNote(prisma, c.get("userId"), parsed.data), false);
  });

  app.onError((error, c) => {
    console.error(error);
    return c.json({ error: "erro interno, tente novamente" }, 500);
  });

  return app;
}
