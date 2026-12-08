import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Hono } from "hono";
import { hasWebBuild, withWebApp } from "../src/web.js";

let dist: string;

beforeAll(() => {
  dist = mkdtempSync(join(tmpdir(), "gymeasy-dist-"));
  mkdirSync(join(dist, "assets"));
  writeFileSync(join(dist, "index.html"), "<!doctype html><title>GymEasy</title>");
  writeFileSync(join(dist, "assets", "app-abc123.js"), "console.log('oi')");
});
afterAll(() => {
  rmSync(dist, { recursive: true, force: true });
});

const api = new Hono().basePath("/api");
api.get("/ping", (c) => c.json({ ok: true }));

describe("site servido pela API", () => {
  it("detecta se o build existe", () => {
    expect(hasWebBuild(dist)).toBe(true);
    expect(hasWebBuild(join(dist, "nao-existe"))).toBe(false);
  });

  it("/api continua indo para a API, inclusive rotas que não existem", async () => {
    const app = withWebApp(api, dist);
    const ok = await app.request("/api/ping");
    expect(await ok.json()).toEqual({ ok: true });

    const missing = await app.request("/api/nada");
    expect(missing.status).toBe(404);
    expect(await missing.text()).not.toContain("GymEasy");
  });

  it("entrega o index.html na raiz e em qualquer caminho do app", async () => {
    const app = withWebApp(api, dist);
    for (const path of ["/", "/historico"]) {
      const response = await app.request(path);
      expect(response.status).toBe(200);
      expect(await response.text()).toContain("<title>GymEasy</title>");
      expect(response.headers.get("cache-control")).toBe("no-cache");
    }
  });

  it("entrega os arquivos de /assets com cache longo", async () => {
    const response = await withWebApp(api, dist).request("/assets/app-abc123.js");
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("console.log");
    expect(response.headers.get("cache-control")).toContain("immutable");
  });

  it("arquivo inexistente é 404, sem cache longo", async () => {
    const response = await withWebApp(api, dist).request("/assets/versao-velha.js");
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBeNull();
  });
});
