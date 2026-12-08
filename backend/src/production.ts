import { PrismaPg } from "@prisma/adapter-pg";
import { createApp } from "./app.js";
import { PrismaClient } from "./generated/prisma/client.js";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente ${name} não definida (veja .env.example)`);
  return value;
}

/** A API com o banco de verdade, configurada pelas variáveis de ambiente. */
export function createProductionApp() {
  const jwtSecret = requireEnv("JWT_SECRET");
  if (jwtSecret.length < 32) throw new Error("JWT_SECRET deve ter pelo menos 32 caracteres");

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: requireEnv("DATABASE_URL") }),
  });
  return createApp({
    prisma,
    jwtSecret,
    // Cookie só por HTTPS fora da máquina local. A Vercel define VERCEL=1.
    secureCookies: process.env.NODE_ENV === "production" || process.env.VERCEL === "1",
  });
}
