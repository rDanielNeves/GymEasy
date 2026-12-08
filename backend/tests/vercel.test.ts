import { describe, expect, it } from "vitest";
import { restoreApiPath } from "../src/vercel.js";

describe("caminho da API na Vercel", () => {
  it("recupera o caminho original guardado pela rota", () => {
    const restored = restoreApiPath(
      new Request("https://gymeasy.app/api?__route=auth/login&x=1", { method: "POST" }),
    );
    expect(new URL(restored.url).pathname).toBe("/api/auth/login");
    expect(new URL(restored.url).search).toBe("?x=1");
    expect(restored.method).toBe("POST");
  });

  it("mantém o corpo da requisição", async () => {
    const restored = restoreApiPath(
      new Request("https://gymeasy.app/api?__route=auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Ana" }),
      }),
    );
    expect(restored.headers.get("content-type")).toBe("application/json");
    expect(await restored.json()).toEqual({ name: "Ana" });
  });

  it("não mexe quando o caminho já chega certo", () => {
    const request = new Request("https://gymeasy.app/api/data");
    expect(restoreApiPath(request)).toBe(request);

    const both = restoreApiPath(new Request("https://gymeasy.app/api/data?__route=data"));
    expect(both.url).toBe("https://gymeasy.app/api/data");
  });
});
