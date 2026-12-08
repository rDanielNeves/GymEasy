import "dotenv/config";
import { serve } from "@hono/node-server";
import { PrismaPg } from "@prisma/adapter-pg";
import { createApp } from "./app.js";
import { PrismaClient } from "./generated/prisma/client.js";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente ${name} não definida (veja .env.example)`);
  return value;
}

const jwtSecret = requireEnv("JWT_SECRET");
if (jwtSecret.length < 32) throw new Error("JWT_SECRET deve ter pelo menos 32 caracteres");

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: requireEnv("DATABASE_URL") }),
});
const app = createApp({
  prisma,
  jwtSecret,
  secureCookies: process.env.NODE_ENV === "production",
});
const port = Number(process.env.PORT ?? 3000);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`API do GymEasy em http://localhost:${String(info.port)}/api`);
});
