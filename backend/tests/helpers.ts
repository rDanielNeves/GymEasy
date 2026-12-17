import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PrismaPGlite } from "pglite-prisma-adapter";
import { createApp, SESSION_COOKIE } from "../src/app.js";
import { PrismaClient } from "../src/generated/prisma/client.js";

const MIGRATIONS = new URL("../prisma/migrations/", import.meta.url);

/** Postgres em memória com as migrações reais aplicadas, e a API apontando para ele. */
export async function createTestApp() {
  const db = new PGlite();
  const folders = readdirSync(MIGRATIONS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const folder of folders) {
    await db.exec(readFileSync(new URL(`${folder}/migration.sql`, MIGRATIONS), "utf8"));
  }
  const prisma = new PrismaClient({ adapter: new PrismaPGlite(db) });
  const app = createApp({ prisma, jwtSecret: "x".repeat(32), secureCookies: false });
  return {
    app,
    prisma,
    async close() {
      await prisma.$disconnect();
      await db.close();
    },
  };
}

type TestApp = Awaited<ReturnType<typeof createTestApp>>["app"];

/** Cliente de teste que guarda o cookie de sessão, como um navegador. */
export class Client {
  private cookie: string | null = null;
  constructor(private readonly app: TestApp) {}

  async request(method: string, path: string, body?: unknown): Promise<Response> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["content-type"] = "application/json";
    if (this.cookie) headers.cookie = this.cookie;
    const response = await this.app.request(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = response.headers.get("set-cookie");
    if (setCookie?.startsWith(`${SESSION_COOKIE}=`)) {
      const value = setCookie.split(";")[0] ?? "";
      this.cookie = value === `${SESSION_COOKIE}=` ? null : value;
    }
    return response;
  }

  /** Cria a conta. Sem convite, só funciona para a primeira conta do banco. */
  async register(name: string, email: string, password = "senha-forte-123", invite?: string) {
    const response = await this.request("POST", "/api/auth/register", {
      name,
      email,
      password,
      ...(invite ? { invite } : {}),
    });
    if (response.status !== 201) throw new Error(`cadastro falhou: ${String(response.status)}`);
    return response;
  }

  /** Gera um convite (precisa estar logado como administrador) e devolve o código. */
  async invite(): Promise<string> {
    const response = await this.request("POST", "/api/family/invites");
    if (response.status !== 201) throw new Error(`convite falhou: ${String(response.status)}`);
    return ((await response.json()) as { token: string }).token;
  }
}
