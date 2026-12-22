import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Client, createTestApp } from "./helpers.js";

// O Supabase dá à chave pública (papel "anon") acesso às tabelas do schema public.
// Com RLS ligado e nenhuma política, esse papel não lê nem grava nada; o servidor,
// dono das tabelas, continua com acesso total.

let ctx: Awaited<ReturnType<typeof createTestApp>>;
beforeEach(async () => {
  ctx = await createTestApp();
  await new Client(ctx.app).register("Ana", "ana@exemplo.com");
});
afterEach(async () => {
  await ctx.close();
});

const TABLES = [
  "users",
  "workouts",
  "workout_exercises",
  "workout_runs",
  "run_exercises",
  "run_sets",
  "measurements",
  "load_decisions",
  "invites",
  "password_resets",
  "exercise_notes",
];

describe("trava das tabelas (RLS)", () => {
  it("está ligada em todas as tabelas do app", async () => {
    const rows = await ctx.prisma.$queryRawUnsafe<{ tablename: string; rowsecurity: boolean }[]>(
      "select tablename, rowsecurity from pg_tables where schemaname = 'public'",
    );
    const off = rows.filter((row) => !row.rowsecurity).map((row) => row.tablename);
    expect(off).toEqual([]);
    expect(rows.map((row) => row.tablename)).toEqual(expect.arrayContaining(TABLES));
  });

  it("a chave pública não vê nem grava nada, mesmo com permissão na tabela", async () => {
    // O banco de teste tem uma conexão só: "set role" vale até o "reset role".
    const db = ctx.prisma;
    await db.$executeRawUnsafe("create role anon nologin");
    await db.$executeRawUnsafe("grant select, insert on all tables in schema public to anon");
    await db.$executeRawUnsafe("set role anon");
    let seen;
    try {
      const users = await db.$queryRawUnsafe<{ n: number }[]>(
        "select count(*)::int as n from users",
      );
      const insert = await db
        .$executeRawUnsafe(
          "insert into exercise_notes (user_id, exercise_id, text, updated_at) values (gen_random_uuid(), 'supino', 'x', now())",
        )
        .then(
          () => "gravou",
          () => "recusado",
        );
      seen = { users: users[0]?.n, insert };
    } finally {
      await db.$executeRawUnsafe("reset role");
    }
    expect(seen).toEqual({ users: 0, insert: "recusado" });
    expect(await ctx.prisma.user.count()).toBe(1);
  });
});
