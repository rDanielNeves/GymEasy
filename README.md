# GymEasy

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

## API

Sessão por cookie `httpOnly` assinado com `JWT_SECRET`, válido por 30 dias.

| Rota                      | Função                                                |
| ------------------------- | ----------------------------------------------------- |
| `POST /api/auth/register` | Cria a conta e já entra                               |
| `POST /api/auth/login`    | Entra                                                 |
| `POST /api/auth/logout`   | Sai                                                   |
| `GET /api/auth/me`        | Perfil de quem está logado                            |
| `GET /api/data`           | Treinos, sessões, medidas e decisões do usuário       |
| `PUT /api/workouts/:id`   | Cria ou edita um treino                               |
| `POST /api/runs`          | Registra uma sessão feita                             |
| `POST /api/measurements`  | Registra uma medida                                   |
| `POST /api/decisions`     | Aceita, ajusta (`loadKg`) ou recusa (`null`) sugestão |

## Scripts (na raiz)

| Script                      | Função                                    |
| --------------------------- | ----------------------------------------- |
| `npm test`                  | Testes de todos os workspaces (Vitest)    |
| `npm run typecheck`         | Checagem de tipos de todos os workspaces  |
| `npm run build`             | Build do frontend (`frontend/dist`)       |
| `npm run lint`              | ESLint com regras TypeScript estritas     |
| `npm run format`            | Formata o código com Prettier             |
| `npm run db:migrate:deploy` | Aplica as migrações pendentes no banco    |
| `npm run db:status`         | Mostra quais migrações já foram aplicadas |

Os testes da API rodam num Postgres em memória (PGlite) com as migrações reais aplicadas;
não precisam de banco nem de internet.
