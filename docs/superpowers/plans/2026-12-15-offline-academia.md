# GymEasy confiável na academia — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nenhuma alteração se perde sem internet; o app abre offline com os últimos dados e é instalável no celular.

**Architecture:** Uma fila de saída (outbox) persistida em localStorage recebe cada `Action` antes do envio; um sincronizador envia em ordem e só remove após sucesso. Um retrato (snapshot) dos dados confirmados pelo servidor, também em localStorage, permite abrir offline: tela = snapshot + ações da fila reaplicadas com `appReducer`. PWA via `vite-plugin-pwa`.

**Tech Stack:** React 19, Vite 8, Vitest + Testing Library (jsdom), `vite-plugin-pwa` (MIT).

**Spec:** `docs/superpowers/specs/2026-12-15-offline-academia-design.md`

## Global Constraints

- Custo zero: nenhuma dependência paga; única dependência nova: `vite-plugin-pwa` (devDependency do frontend).
- **Sem mudança no backend.** Reenvio é seguro do lado do cliente: `PUT /workouts/:id` e `POST /decisions` já são upsert; `POST /runs` e `POST /measurements` respondem **409** se o id já existe → tratar como "já salvo" nessas duas ações; exclusões respondem **404** se já não existe → tratar como "já feito".
- Textos de interface em português, no tom dos existentes.
- Chaves de localStorage com prefixo `gymeasy.` (como `gymeasy.onboarding.done`).
- Toda leitura/escrita de localStorage em `try/catch` (padrão de `state/onboarding.ts`): armazenamento indisponível não pode quebrar o app.
- Trabalho na branch `feat/offline-academia`; não incluir nos commits as alterações pendentes do dono (`.gitignore`, `concurrently`) sem o ok dele.

## Review Focus

1. Abrir o app offline **sem** snapshot (primeiro uso, ou após sair) → continua a tela atual "Tentar de novo", sem quebrar. (teste na Task 3)
2. Terminar um treino de um treino que foi excluído antes do envio → servidor responde 404 em `finishRun`: é rejeição (descarta + avisa), não "já feito"; só exclusões tratam 404 como sucesso. (teste na Task 1)
3. Várias ações na fila e a 2ª falha por rede → a 3ª **não** é enviada antes da 2ª (ordem: o treino antes da sessão feita nele). (teste na Task 2)
4. Logout com itens pendentes e login de outra conta → a fila de um usuário nunca é enviada na sessão de outro. (teste na Task 1)
5. localStorage com JSON corrompido → trata como vazio, sem exceção. (teste na Task 1)

---

### Task 1: Fila e retrato persistidos (funções puras)

**Files:**
- Create: `frontend/src/state/outbox.ts`
- Test: `frontend/tests/outbox.test.ts`

**Interfaces:**
- Produces:
  - `type SendOutcome = "sent" | "retry" | "rejected" | "signedOut"`
  - `classifyFailure(action: Action, error: unknown): SendOutcome` — `ApiError` status 0 ou ≥500 → `"retry"`; 401 → `"signedOut"`; 409 em `finishRun`/`addMeasurement` → `"sent"`; 404 em `deleteWorkout`/`deleteRun`/`deleteMeasurement` → `"sent"`; qualquer outro 4xx → `"rejected"`; erro que não é `ApiError` → `"retry"`.
  - `loadOutbox(userId: string): Action[]` / `saveOutbox(userId: string, actions: readonly Action[]): void` — chave `gymeasy.outbox.<userId>`.
  - `loadSnapshot(userId: string): UserData | null` / `saveSnapshot(userId: string, data: UserData): void` / `clearSnapshot(userId: string): void` — chave `gymeasy.snapshot.<userId>`.
  - `rememberUser(user: UserProfile | null): void` / `loadLastUser(): UserProfile | null` — chave `gymeasy.lastUser` guarda o perfil, para abrir offline sem `/auth/me`; `null` apaga.
  - `applyActions(data: UserData, actions: readonly Action[]): UserData` — dobra `appReducer` sobre `{ ...data, exercises: EXERCISE_LIBRARY }` e devolve só os campos de `UserData` (`workouts`, `runs`, `measurements`, `decidedAt`).

- [ ] **Step 1: Criar a branch** — `git switch -c feat/offline-academia`.
- [ ] **Step 2: Testes que falham** em `outbox.test.ts`:
  - `classifyFailure`: tabela com `[ação, status, esperado]` cobrindo: `finishRun` 0→retry, 503→retry, 401→signedOut, 409→sent, 404→rejected; `addMeasurement` 409→sent, 400→rejected; `deleteRun` 404→sent; `saveWorkout` 404→rejected; `new Error("x")`→retry.
  - fila: `saveOutbox("u-1", [a, b])` → `loadOutbox("u-1")` igual a `[a, b]`; `loadOutbox("u-2")` → `[]` (Review Focus 4).
  - corrompido: `localStorage.setItem("gymeasy.outbox.u-1", "{")` → `loadOutbox("u-1")` → `[]`; idem snapshot → `null` (Review Focus 5).
  - `applyActions(EMPTY_DATA, [{ type: "addMeasurement", entry }])` → `measurements` contém `entry`.
  - `rememberUser(ANA)` → `loadLastUser()` igual a `ANA`; `rememberUser(null)` → `null`.
- [ ] **Step 3:** `npm test -w @gymeasy/frontend -- outbox` → FAIL (módulo não existe).
- [ ] **Step 4:** Implementar `outbox.ts` conforme Interfaces.
- [ ] **Step 5:** `npm test -w @gymeasy/frontend -- outbox` → PASS.
- [ ] **Step 6:** Commit: `git add -- frontend/src/state/outbox.ts frontend/tests/outbox.test.ts docs/superpowers && git commit -m "fila de envio e retrato local persistidos" -- frontend/src/state/outbox.ts frontend/tests/outbox.test.ts docs/superpowers`

### Task 2: Sincronizador

**Files:**
- Create: `frontend/src/state/syncer.ts`
- Test: `frontend/tests/syncer.test.ts`

**Interfaces:**
- Consumes: Task 1 (`classifyFailure`, `loadOutbox`, `saveOutbox`, `loadSnapshot`, `saveSnapshot`, `applyActions`); `persistAction` de `state/sync.ts`.
- Produces:
  ```ts
  interface SyncEvents {
    onPendingChange(pending: number, offline: boolean): void;
    onRejected(action: Action, message: string): void;
    onSignedOut(): void;
  }
  interface Syncer {
    enqueue(action: Action): void;   // grava na fila e dispara flush
    flush(): Promise<void>;          // envia em ordem; para no 1º "retry" ou "signedOut"
    pending(): number;
  }
  function createSyncer(api: Api, userId: string, events: SyncEvents): Syncer
  ```
  - Em `"sent"`: remove da fila e grava `saveSnapshot(userId, applyActions(snapshot, [action]))` (o retrato = só o que o servidor confirmou).
  - Em `"rejected"`: remove da fila, chama `onRejected(action, error.message)`, continua com a próxima.
  - Em `"retry"`: mantém, `onPendingChange(n, true)`, para.
  - Em `"signedOut"`: mantém, chama `onSignedOut()`, para.
  - `flush` chamado durante outro `flush` reaproveita a mesma promessa (sem envio em paralelo).

- [ ] **Step 1: Testes que falham** (`fakeApi` de `tests/fake-api.ts`, localStorage limpo em `afterEach`):
  - "envia em ordem e esvazia a fila": 2 ações → `saveWorkout` chamado antes de `saveRun`; `pending()` = 0; `loadOutbox` = `[]`.
  - "sem rede, mantém e para na primeira" (Review Focus 3): `saveWorkout` rejeita com `ApiError(…, 0)` → `saveRun` não chamado; `pending()` = 2; `onPendingChange` chamado com `(2, true)`. Depois `saveWorkout` resolve → `flush()` → ambos enviados, `pending()` = 0.
  - "recusa do servidor descarta e avisa": `addMeasurement` rejeita `ApiError("valor fora da faixa", 400)` → `onRejected` com `"valor fora da faixa"`; fila vazia.
  - "409 em sessão conta como salvo": `saveRun` rejeita 409 → fila vazia, `onRejected` não chamado.
  - "401 guarda a fila e avisa": → `onSignedOut` chamado; `pending()` = 1.
  - "atualiza o retrato só com o confirmado": após envio de `addMeasurement`, `loadSnapshot("u-1").measurements` contém a medida.
  - "a fila sobrevive a recarregar": `enqueue` com rede caída → novo `createSyncer` com mesmo userId → `pending()` = 1.
- [ ] **Step 2:** `npm test -w @gymeasy/frontend -- syncer` → FAIL.
- [ ] **Step 3:** Implementar `createSyncer` conforme Interfaces.
- [ ] **Step 4:** `npm test -w @gymeasy/frontend -- syncer` → PASS.
- [ ] **Step 5:** Commit por path (`frontend/src/state/syncer.ts`, `frontend/tests/syncer.test.ts`): "sincronizador com novas tentativas".

### Task 3: Ligar ao app (Root + indicador)

**Files:**
- Modify: `frontend/src/Root.tsx`, `frontend/src/App.tsx`, `frontend/src/styles.css`
- Test: `frontend/tests/root.test.tsx`

**Interfaces:**
- Consumes: Task 1 e Task 2.
- Produces: `App` ganha prop opcional `syncStatus?: string | null`, mostrada como `<p role="status" className="sync-status">` logo abaixo do cabeçalho.

Comportamento:
- `resumeSession`: com sucesso → `rememberUser(user)`, `saveSnapshot(user.id, data)` e abre com `applyActions(data, loadOutbox(user.id))`. Em erro de rede (status 0 ou ≥500) **com** `loadLastUser()` e snapshot → abre "ready" com `applyActions(snapshot, loadOutbox(id))`; sem snapshot → fase `"offline"` atual (Review Focus 1). 401 → `signedOut` (como hoje).
- `handleAction` → `syncer.enqueue(action)`. **Remover** o recarregamento do servidor em falha de rede e a constante `SAVE_FAILED`.
- `onRejected` → `notice` = `Não foi possível salvar uma alteração: ${message}. Ela foi descartada.` e recarrega do servidor (`enter(user)`), para a tela não mostrar o descartado.
- `onSignedOut` → fase `signedOut`; a fila fica guardada e é enviada após o login (`enter` chama `flush`).
- Gatilhos de `flush`: ao entrar, evento `online` da janela, e `setInterval` de 30 000 ms; limpar no unmount.
- `syncStatus`: `pending = 0` → `null`; offline → `Sem conexão — ${n} alteraç${n === 1 ? "ão" : "ões"} aguardando envio`; online com pendentes → `${n} alteraç… aguardando envio`.
- Logout → `rememberUser(null)` e `clearSnapshot(id)`; a fila do usuário fica (só é enviada quando ele entrar de novo).

- [ ] **Step 1: Testes que falham** em `root.test.tsx`:
  - Substituir "se salvar falhar, avisa e volta ao que está salvo" por: "sem rede ao salvar, mantém a medida na tela e mostra pendente": `addMeasurement` rejeita `ApiError(…, 0)` → texto da medida continua visível; `screen.getByRole("status")` contém `1 alteração aguardando envio`; `loadData` chamado só 1 vez.
  - "envia quando a conexão volta": mesmo cenário, depois `addMeasurement` resolve e `window.dispatchEvent(new Event("online"))` → `addMeasurement` chamado 2× e o status some.
  - "recusa do servidor avisa e volta ao que está salvo": `addMeasurement` rejeita `ApiError("valor fora da faixa", 400)` → alerta contém `valor fora da faixa` e `Ela foi descartada`; `loadData` chamado 2×.
  - "abre sem internet com os últimos dados": 1º render online com treino "Treino da Ana" → unmount → 2º render com `me` rejeitando `ApiError(…, 0)` → vê "Treino da Ana".
  - Manter "sem servidor, oferece tentar de novo" (sem snapshot) passando.
- [ ] **Step 2:** `npm test -w @gymeasy/frontend -- root` → os novos FAIL.
- [ ] **Step 3:** Implementar em `Root.tsx`/`App.tsx`; estilo `.sync-status` discreto (texto pequeno, cor `muted`) em `styles.css`.
- [ ] **Step 4:** `npm test -w @gymeasy/frontend` e `npm run typecheck` → tudo PASS.
- [ ] **Step 5:** Commit por path dos 4 arquivos: "app mantém alterações sem internet e envia depois".

### Task 4: Instalável (PWA)

**Files:**
- Modify: `frontend/package.json` (+ `package-lock.json`), `frontend/vite.config.ts`, `frontend/index.html`, `frontend/src/main.tsx`
- Create: `frontend/public/icon.svg`, `frontend/public/icon-192.png`, `frontend/public/icon-512.png`, `frontend/src/pwa.d.ts` se os tipos de `virtual:pwa-register` exigirem

- [ ] **Step 1:** `npm install -D vite-plugin-pwa -w @gymeasy/frontend` (autorizado pelo dono). Confirmar que a versão suporta Vite 8 (`npm ls vite-plugin-pwa`; peer warnings = parar e avisar).
- [ ] **Step 2:** Ícone: `icon.svg` simples (halter sobre fundo na cor primária de `theme.ts`); gerar os PNG 192 e 512 a partir dele com um script descartável no scratchpad (PowerShell + System.Drawing, sem dependência nova). Só os PNG/SVG entram no repo.
- [ ] **Step 3:** `VitePWA({ registerType: "autoUpdate", manifest: { name: "GymEasy", short_name: "GymEasy", lang: "pt-BR", start_url: "/", display: "standalone", theme_color, background_color, icons: [192, 512 (+ purpose "maskable" no 512)] }, workbox: { navigateFallback: "/index.html", navigateFallbackDenylist: [/^\/api\//] } })`. `/api` **nunca** é cacheado pelo service worker (a fila cuida dos dados).
- [ ] **Step 4:** `index.html`: `<meta name="theme-color">` e `<link rel="apple-touch-icon" href="/icon-192.png">`. `main.tsx`: `registerSW({ immediate: true })` de `virtual:pwa-register`.
- [ ] **Step 5:** `npm run build -w @gymeasy/frontend` → gera `dist/sw.js` e `dist/manifest.webmanifest`. Conferir em `scripts/build-vercel.mjs` que esses arquivos vão para a raiz servida.
- [ ] **Step 6:** `npm test` (raiz), `npm run lint`, `npm run typecheck` → PASS.
- [ ] **Step 7:** Commit por path (sem `.gitignore` e sem o `concurrently` pendente do dono — se o lock misturar as duas mudanças, parar e perguntar).

### Task 5: Validação manual

- [ ] `npm run build -w @gymeasy/frontend && npm run preview -w @gymeasy/frontend`; no Chrome DevTools > Application: manifest sem erros e service worker ativo; Lighthouse "Installable".
- [ ] DevTools > Network "Offline": registrar uma medida → aparece pendente; voltar online → enviada; recarregar offline → app abre com os dados.
- [ ] Depois do deploy (só com ok do dono): no celular, instalar na tela inicial e repetir em modo avião.
