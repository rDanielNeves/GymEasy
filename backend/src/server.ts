import "dotenv/config";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { createProductionApp } from "./production.js";
import { hasWebBuild, withWebApp } from "./web.js";

const app = createProductionApp();
const port = Number(process.env.PORT ?? 3000);

// Com o frontend já compilado (npm run build), o mesmo servidor entrega o site.
const distDir =
  process.env.WEB_DIST ?? fileURLToPath(new URL("../../frontend/dist", import.meta.url));
const serveWeb = hasWebBuild(distDir);
const server = serveWeb ? withWebApp(app, distDir) : app;

serve({ fetch: server.fetch, port }, (info) => {
  const base = `http://localhost:${String(info.port)}`;
  console.log(`API do GymEasy em ${base}/api`);
  if (serveWeb) console.log(`Site do GymEasy em ${base}`);
});
