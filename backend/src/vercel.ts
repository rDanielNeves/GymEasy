import { getRequestListener } from "@hono/node-server";
import { createProductionApp } from "./production.js";

// Entrada da API na Vercel. O build (scripts/build-vercel.mjs) empacota este arquivo, com
// todas as dependências, numa função que atende /api/*.

/** Parâmetro em que a rota da Vercel guarda o caminho original (ver build-vercel.mjs). */
export const ROUTE_PARAM = "__route";

/**
 * A Vercel manda /api/auth/login para a função como /api?__route=auth/login. Aqui o caminho
 * original volta, para o roteador da API. Se a requisição já chegar com o caminho certo,
 * nada muda.
 */
export function restoreApiPath(request: Request): Request {
  const url = new URL(request.url);
  const route = url.searchParams.get(ROUTE_PARAM);
  if (route === null) return request;
  url.searchParams.delete(ROUTE_PARAM);
  if (url.pathname === "/api" || url.pathname === "/api/") url.pathname = `/api/${route}`;
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  return new Request(url, {
    method: request.method,
    headers: request.headers,
    body: hasBody ? request.body : null,
    // Exigido pelo Node quando o corpo é um stream.
    duplex: "half",
  });
}

let app: ReturnType<typeof createProductionApp> | undefined;

export default getRequestListener((request) => {
  // Criada no primeiro acesso e reaproveitada enquanto a função estiver ativa.
  app ??= createProductionApp();
  return app.fetch(restoreApiPath(request));
});
