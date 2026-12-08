import type { UserProfile } from "@gymeasy/shared";
import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { sign, verify } from "hono/jwt";
import type { z } from "zod";
import { Prisma, type PrismaClient } from "./generated/prisma/client.js";
import { DUMMY_HASH, hashPassword, verifyPassword } from "./password.js";
import {
  addMeasurement,
  decideLoad,
  loadUserData,
  saveRun,
  saveWorkout,
  type SaveResult,
} from "./repository.js";
import {
  decisionSchema,
  loginSchema,
  measurementSchema,
  registerSchema,
  runSchema,
  workoutSchema,
} from "./schemas.js";

export const SESSION_COOKIE = "gymeasy_session";
const SESSION_DAYS = 30;
const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60;

export interface AppOptions {
  readonly prisma: PrismaClient;
  readonly jwtSecret: string;
  /** Cookie só por HTTPS. Ligado em produção. */
  readonly secureCookies: boolean;
}

type Env = { Variables: { userId: string } };

async function parseBody<T extends z.ZodType>(
  c: Context,
  schema: T,
): Promise<{ ok: true; data: z.infer<T> } | { ok: false; response: Response }> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return { ok: false, response: c.json({ error: "corpo da requisição inválido" }, 400) };
  }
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

export function createApp({ prisma, jwtSecret, secureCookies }: AppOptions) {
  const app = new Hono<Env>().basePath("/api");

  async function startSession(c: Context, userId: string) {
    const token = await sign(
      { sub: userId, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS },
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

  const profile = (user: { id: string; name: string; email: string }): UserProfile => ({
    id: user.id,
    name: user.name,
    email: user.email,
  });

  // ---- Contas ----

  app.post("/auth/register", async (c) => {
    const parsed = await parseBody(c, registerSchema);
    if (!parsed.ok) return parsed.response;
    const { name, email, password } = parsed.data;
    const taken = c.json({ error: "este e-mail já tem cadastro" }, 409);
    if (await prisma.user.findUnique({ where: { email } })) return taken;
    try {
      const user = await prisma.user.create({
        data: { name, email, passwordHash: await hashPassword(password) },
      });
      await startSession(c, user.id);
      return c.json(profile(user), 201);
    } catch (error) {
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
    await startSession(c, user.id);
    return c.json(profile(user));
  });

  app.post("/auth/logout", (c) => {
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.body(null, 204);
  });

  // ---- Rotas que exigem sessão ----

  app.use("*", async (c, next) => {
    if (c.req.path.startsWith("/api/auth/") && c.req.path !== "/api/auth/me") return next();
    const token = getCookie(c as Context, SESSION_COOKIE);
    if (!token) return c.json({ error: "faça login para continuar" }, 401);
    try {
      const payload = await verify(token, jwtSecret, "HS256");
      if (typeof payload.sub !== "string") throw new Error("token sem usuário");
      c.set("userId", payload.sub);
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

  app.get("/data", async (c) => c.json(await loadUserData(prisma, c.get("userId"))));

  app.put("/workouts/:id", async (c) => {
    const workoutId = c.req.param("id");
    if (!/^[0-9a-f-]{36}$/i.test(workoutId)) return c.json({ error: "id inválido" }, 400);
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

  app.onError((error, c) => {
    console.error(error);
    return c.json({ error: "erro interno, tente novamente" }, 500);
  });

  return app;
}
