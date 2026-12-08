import { existsSync } from "node:fs";
import { join } from "node:path";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";

type ApiApp = { fetch: (request: Request) => Response | Promise<Response> };

/**
 * Junta a API e o site num só servidor: /api/* vai para a API e o resto vem do build do
 * frontend (frontend/dist). Caminhos sem arquivo, como /historico, recebem o index.html,
 * porque quem navega entre as telas é o próprio app.
 */
export function withWebApp(api: ApiApp, distDir: string) {
  const app = new Hono();
  const indexFile = join(distDir, "index.html");

  app.all("/api/*", (c) => api.fetch(c.req.raw));

  // Cache definido depois da resposta pronta: o serveStatic monta a resposta antes do onFound.
  app.use("*", async (c, next) => {
    await next();
    if (!c.res.ok) return;
    // Os arquivos de /assets têm o hash do conteúdo no nome: podem ficar em cache para sempre.
    c.res.headers.set(
      "Cache-Control",
      c.req.path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
    );
  });

  app.use("*", serveStatic({ root: distDir }));
  // Arquivo que não existe (ex.: um .js de uma versão antiga) é 404, não o index.html.
  app.get("*", (c, next) => (/\.[a-z0-9]+$/i.test(c.req.path) ? c.notFound() : next()));
  app.get("*", serveStatic({ path: indexFile }));

  return app;
}

/** O build do frontend existe? Em desenvolvimento não existe: quem serve o site é o Vite. */
export function hasWebBuild(distDir: string): boolean {
  return existsSync(join(distDir, "index.html"));
}
