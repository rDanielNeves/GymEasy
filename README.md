# GymEasy

[![CI](https://github.com/rDanielNeves/GymEasy/actions/workflows/ci.yml/badge.svg)](https://github.com/rDanielNeves/GymEasy/actions/workflows/ci.yml)

Aplicativo de acompanhamento de academia: cada pessoa tem sua conta e registra treinos,
sessões e medidas corporais; o app sugere quando aumentar a carga.

Monorepo com npm workspaces:

```
frontend/   app React + Vite (telas, estado, testes de UI)
backend/    API Hono + Prisma (contas, dados por usuário, migrações)
shared/     regras de negócio e tipos usados pelos dois lados (@gymeasy/shared)
docs/       capturas de tela
```

As regras de `@gymeasy/shared` (limites de carga e repetições, progressão de carga, catálogo
de exercícios) valem na tela e na API: o servidor recusa o que a tela também recusaria.

## Requisitos

- Node.js 22.x
- npm
- Um banco PostgreSQL (o projeto usa Supabase)

## Primeira vez

1. `npm install`
2. Copie `backend/.env.example` para `backend/.env` e preencha `DATABASE_URL` e `JWT_SECRET`.
3. `npm run db:generate` para gerar o cliente Prisma.
4. `npm run db:migrate:deploy` para criar as tabelas no banco.

## Rodando

Em dois terminais:

- `npm run dev:api`: API em http://localhost:3000/api
- `npm run dev:web`: app em http://localhost:5173 (o Vite repassa `/api` para a API)

## Colocar no ar

O site e a API ficam sempre no mesmo endereço: `/api/*` vai para a API e o resto para o
site. Assim o cookie de sessão funciona sem configurar CORS.

### Vercel

O [`vercel.json`](vercel.json) já configura tudo: o build (`npm run build:vercel`) gera o
cliente Prisma, aplica as migrações no banco, compila o site e roda
[`scripts/build-vercel.mjs`](scripts/build-vercel.mjs), que empacota a API numa função e
monta as rotas no formato da [Build Output API](https://vercel.com/docs/build-output-api/v3).

1. Na Vercel, **Add New → Project** e importe o repositório do GitHub. Deixe as
   configurações de build como vieram (o `vercel.json` manda).
2. Em **Environment Variables**, cadastre:
   - `DATABASE_URL`: a string de conexão do **Session pooler** do Supabase (Project Settings
     → Database → Connection string → Session pooler). A conexão direta
     (`db.<projeto>.supabase.co`) só funciona por IPv6, que a Vercel não usa.
     Caracteres especiais da senha vão codificados (`@` vira `%40`, `#` vira `%23`).
   - `JWT_SECRET`: um segredo novo, com pelo menos 32 caracteres.
3. **Deploy**. Cada push na `main` publica de novo.

### Outras hospedagens (servidor Node)

Em hospedagens que rodam um servidor Node sempre ligado (Render, Railway, Fly.io, uma
VPS…), o próprio backend serve o build do frontend (`frontend/dist`):

| Configuração              | Valor                                                          |
| ------------------------- | -------------------------------------------------------------- |
| Comando de build          | `npm ci --include=dev && npm run db:generate && npm run build` |
| Comando antes de publicar | `npm run db:migrate:deploy` (aplica as migrações no banco)     |
| Comando de início         | `npm start`                                                    |
| Variáveis de ambiente     | `DATABASE_URL`, `JWT_SECRET` e `NODE_ENV=production`           |
| Porta                     | a da variável `PORT`, que a hospedagem costuma definir sozinha |

- `--include=dev` é necessário porque o build usa ferramentas de desenvolvimento (Vite,
  Prisma CLI, tsx), e algumas hospedagens as pulam por padrão.
- Com `NODE_ENV=production` o cookie de sessão só trafega por HTTPS. As hospedagens acima já
  dão HTTPS.
- Use um `JWT_SECRET` novo para produção, diferente do `.env` local.
- Para testar em casa como em produção: `npm run build` e depois `npm start`; o site abre em
  http://localhost:3000.

## API

Sessão por cookie `httpOnly` assinado com `JWT_SECRET`, válido por 30 dias.

| Rota                           | Função                                                 |
| ------------------------------ | ------------------------------------------------------ |
| `POST /api/auth/register`      | Cria a conta e já entra                                |
| `POST /api/auth/login`         | Entra                                                  |
| `POST /api/auth/logout`        | Sai                                                    |
| `GET /api/auth/me`             | Perfil de quem está logado                             |
| `PATCH /api/auth/me`           | Troca o nome (`name`)                                  |
| `PUT /api/auth/password`       | Troca a senha (`currentPassword`, `newPassword`)       |
| `DELETE /api/auth/me`          | Exclui a conta e todos os dados (pede `password`)      |
| `GET /api/data`                | Treinos, sessões, medidas e decisões do usuário        |
| `PUT /api/workouts/:id`        | Cria ou edita um treino                                |
| `DELETE /api/workouts/:id`     | Exclui um treino (as sessões feitas com ele continuam) |
| `POST /api/runs`               | Registra uma sessão feita                              |
| `DELETE /api/runs/:id`         | Exclui uma sessão                                      |
| `POST /api/measurements`       | Registra uma medida                                    |
| `DELETE /api/measurements/:id` | Exclui uma medida                                      |
| `POST /api/decisions`          | Aceita, ajusta (`loadKg`) ou recusa (`null`) sugestão  |

## Scripts (na raiz)

| Script                      | Função                                    |
| --------------------------- | ----------------------------------------- |
| `npm test`                  | Testes de todos os workspaces (Vitest)    |
| `npm run typecheck`         | Checagem de tipos de todos os workspaces  |
| `npm run build`             | Build do frontend (`frontend/dist`)       |
| `npm start`                 | Servidor de produção: site e API juntos   |
| `npm run lint`              | ESLint com regras TypeScript estritas     |
| `npm run format`            | Formata o código com Prettier             |
| `npm run db:migrate:deploy` | Aplica as migrações pendentes no banco    |
| `npm run db:status`         | Mostra quais migrações já foram aplicadas |

Os testes da API rodam num Postgres em memória (PGlite) com as migrações reais aplicadas;
não precisam de banco nem de internet.

O GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) roda lint,
formatação, tipos, testes e build a cada push.
