// Monta a saída da Vercel (Build Output API v3) em .vercel/output:
//   static/                o site (frontend/dist)
//   functions/api.func/    a API num arquivo só, com todas as dependências
//   config.json            as rotas: /api/* vai para a função, o resto para o site
// Roda depois de `npm run build` (frontend) e `npm run db:generate` (cliente Prisma).
// Referência: https://vercel.com/docs/build-output-api/v3

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = `${root}.vercel/output`;
const dist = `${root}frontend/dist`;
const func = `${out}/functions/api.func`;

if (!existsSync(`${dist}/index.html`)) {
  throw new Error("frontend/dist não existe: rode `npm run build` antes.");
}

rmSync(out, { recursive: true, force: true });
mkdirSync(func, { recursive: true });

// Site
cpSync(dist, `${out}/static`, { recursive: true });

// API
await build({
  entryPoints: [`${root}backend/src/vercel.ts`],
  outfile: `${func}/index.mjs`,
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  // Dependências em CommonJS (como o pg) usam require; no ESM ele precisa ser criado.
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
  // Drivers opcionais do pg que o projeto não usa.
  external: ["pg-native"],
  logLevel: "warning",
});

writeFileSync(
  `${func}/.vc-config.json`,
  JSON.stringify(
    {
      runtime: "nodejs22.x",
      handler: "index.mjs",
      launcherType: "Nodejs",
      shouldAddHelpers: false,
      supportsResponseStreaming: true,
    },
    null,
    2,
  ),
);

// Tudo vem do próprio domínio (scripts, estilos, fontes, ícones e a API): o resto é bloqueado.
// Se um dia entrar algo de fora (fonte, análise de uso), ele precisa ser liberado aqui.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const SECURITY_HEADERS = {
  "content-security-policy": CONTENT_SECURITY_POLICY,
  "strict-transport-security": "max-age=31536000",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
};

writeFileSync(
  `${out}/config.json`,
  JSON.stringify(
    {
      version: 3,
      routes: [
        // Cabeçalhos de segurança em todas as respostas, do site e da API.
        { src: "^/(.*)$", headers: SECURITY_HEADERS, continue: true },
        // Arquivos de /assets têm o hash no nome: cache longo.
        {
          src: "^/assets/(.*)$",
          headers: { "cache-control": "public, max-age=31536000, immutable" },
          continue: true,
        },
        // A API: o caminho original vai no parâmetro __route (ver backend/src/vercel.ts).
        { src: "^/api/?$", dest: "/api" },
        { src: "^/api/(.*)$", dest: "/api?__route=$1" },
        { handle: "filesystem" },
        // Arquivo inexistente é 404; qualquer outro caminho abre o app.
        { src: "^/assets/.*$", status: 404 },
        { src: "^/(.*)$", dest: "/index.html" },
      ],
    },
    null,
    2,
  ),
);

console.log("Saída da Vercel pronta em .vercel/output");
