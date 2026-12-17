import { createHash, randomBytes } from "node:crypto";

// Códigos de uso único (convites e links de nova senha). O código vai no link; o banco guarda
// só o SHA-256 dele, para um vazamento do banco não entregar links válidos.

export const INVITE_DAYS = 7;
export const RESET_MINUTES = 60;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashToken(token) };
}
