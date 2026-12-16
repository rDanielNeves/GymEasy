# Planos prontos, trocar exercício e meta da semana — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O app monta divisões prontas (AB–ABCDE) editáveis, deixa trocar exercícios por alternativas do mesmo músculo e mostra meta da semana + sequência.

**Architecture:** Catálogo ampliado e gerador de plano são funções puras em `@gymeasy/shared`. Meta/sequência são funções puras no frontend, com a meta guardada em localStorage. Telas novas despacham as ações que já existem (`saveWorkout`, `finishRun`), então tudo passa pela fila offline da parte 1. Sem mudança de backend.

**Tech Stack:** TypeScript, React 19, Vitest + Testing Library (jsdom).

**Spec:** `docs/superpowers/specs/2026-12-16-planos-prontos-design.md`

## Global Constraints

- Custo zero; nenhuma dependência nova. Sem mudança no backend nem no banco.
- Os 6 ids atuais do catálogo continuam: `supino`, `crucifixo`, `remada`, `agachamento`, `leg-press` e `rosca`.
- Grupos: `Peito`, `Costas`, `Pernas`, `Glúteos`, `Ombros`, `Bíceps`, `Tríceps`, `Abdômen` — 5 a 8 exercícios cada.
- Textos em português, tom positivo e neutro (nunca "você falhou").
- Semana: segunda 00:00 a domingo 23:59, horário do aparelho.
- localStorage com prefixo `gymeasy.` e sempre em `try/catch`.
- Testes de tela com `// @vitest-environment jsdom` na 1ª linha.
- Trabalho na branch `feat/planos-prontos`, criada a partir de `feat/offline-academia`.
- Verificação de cada tarefa: `npm test`, `npm run lint`, `npm run typecheck` na raiz.

## Review Focus

1. Trocar por um exercício que já está no mesmo treino → ele não aparece entre as alternativas (o rascunho da sessão é indexado pelo id). (Task 6)
2. Sessão no domingo 23:30 conta para aquela semana; segunda 00:00 já é semana nova. (Task 3)
3. Meta guardada inválida (`"abc"`, `0`, `99`, JSON quebrado) → usa o padrão, sem erro. (Task 3)
4. Montar plano sem internet → os treinos aparecem na hora e vão para a fila (uma ação `saveWorkout` por treino). (Task 4)
5. Sessões antigas com os 6 ids originais continuam com nome no histórico. (Task 1)

---

### Task 1: Catálogo ampliado e alternativas

**Files:**

- Modify: `shared/src/catalog.ts`
- Test: `shared/tests/catalog.test.ts`

**Interfaces:**

- Produces: `EXERCISE_LIBRARY` (~60 itens, mesma forma `Exercise`); `MUSCLE_GROUPS: readonly string[]` (os 8 grupos, nessa ordem); `alternativesFor(exerciseId: string, exclude?: readonly string[]): Exercise[]` — mesmo `muscleGroup`, sem o próprio e sem os ids em `exclude`, na ordem do catálogo; id desconhecido → `[]`.

- [ ] **Step 0:** `git switch -c feat/planos-prontos` (a partir de `feat/offline-academia`).
- [ ] **Step 1: Testes que falham** (`catalog.test.ts`):
  - ids únicos; `EXERCISE_LIBRARY.length >= 55`.
  - os 6 ids originais existem, com o mesmo `name` de antes.
  - cada grupo de `MUSCLE_GROUPS` tem entre 5 e 8 exercícios; todo exercício tem grupo dentro de `MUSCLE_GROUPS`.
  - `alternativesFor("supino")`: todos `Peito`, sem `supino`, `length >= 4`.
  - `alternativesFor("supino", ["crucifixo"])` não contém `crucifixo`.
  - `alternativesFor("nao-existe")` → `[]`.
- [ ] **Step 2:** `npm test -w @gymeasy/shared -- catalog` → FAIL.
- [ ] **Step 3:** Ampliar o catálogo (compostos e isolados comuns de academia; `bodyPart` `lower` para Pernas/Glúteos, `upper` para o resto; `loadType` `per_side` para halteres) e implementar `MUSCLE_GROUPS`, `alternativesFor`.
- [ ] **Step 4:** `npm test -w @gymeasy/shared -- catalog` → PASS; `npm test -w @gymeasy/frontend` → PASS (telas que listam o catálogo continuam).
- [ ] **Step 5:** Commit por path: "catálogo com ~60 exercícios e alternativas por músculo".

### Task 2: Gerador de plano

**Files:**

- Create: `shared/src/plans.ts` (exportar em `shared/src/index.ts`)
- Test: `shared/tests/plans.test.ts`

**Interfaces:**

- Consumes: `EXERCISE_LIBRARY` (Task 1), `validateReps`, `validateSetCount` de `limits.ts`.
- Produces: `type PlanDays = 2 | 3 | 4 | 5`; `buildPlan(days: PlanDays, newId: () => string): Workout[]`.
  Divisões (spec): 2 = superiores / inferiores; 3 = peito+ombros+tríceps / costas+bíceps / pernas+glúteos; 4 = peito+tríceps / costas+bíceps / pernas+glúteos / ombros+abdômen; 5 = peito / costas / pernas+glúteos / ombros+abdômen / bíceps+tríceps.
  Nome `Treino ${letra} — ${título}` (ex.: `Treino A — Peito e tríceps`); `muscleGroup` = grupo principal (primeiro da lista); 4–6 exercícios; compostos 4×8, isolados 3×12; `targetLoadKg: 0`.

- [ ] **Step 1: Testes que falham:** para cada `days` de 2 a 5: `length === days`; nomes começam com `Treino A —`, `Treino B —`… em ordem; cada treino tem 4–6 exercícios, todos com id no catálogo, sem id repetido no treino; `validateSetCount(plannedSets)` e `validateReps(targetReps)` → `null`; `targetLoadKg === 0`; ids dos treinos vêm de `newId` (ex.: contador `"w-1"`, `"w-2"`…). `buildPlan(3, …)[2].muscleGroup === "Pernas"`.
- [ ] **Step 2:** `npm test -w @gymeasy/shared -- plans` → FAIL.
- [ ] **Step 3:** Implementar `buildPlan` com as divisões como dados (tabela letra → título → ids escolhidos à mão do catálogo).
- [ ] **Step 4:** `npm test -w @gymeasy/shared -- plans` → PASS.
- [ ] **Step 5:** Commit por path: "gerador de planos AB a ABCDE".

### Task 3: Meta da semana e sequência (funções puras)

**Files:**

- Create: `frontend/src/state/weekly.ts`
- Test: `frontend/tests/weekly.test.ts`

**Interfaces:**

- Produces:
  - `weekStart(date: Date): Date` — segunda 00:00 local da semana de `date`.
  - `interface WeeklyProgress { done: number; goal: number; streak: number }`
  - `weeklyProgress(runs: readonly WorkoutRun[], goal: number, now: Date): WeeklyProgress` — `done` = sessões com `startedAt` na semana de `now`; `streak` = semanas seguidas com `done >= goal`, contando de trás para frente a partir da semana passada, **mais 1** se a semana atual já bateu a meta.
  - `loadWeeklyGoal(userId: string | null, workoutsCount: number): number` — chave `gymeasy.weeklyGoal.${userId ?? "local"}`; valor inteiro de 1 a 7 é usado; senão padrão = `workoutsCount` limitado a 2..6.
  - `saveWeeklyGoal(userId: string | null, goal: number): void`.

- [ ] **Step 1: Testes que falham** (datas locais com `new Date(2026, 0, d, h, m)`; 12/01/2026 é segunda):
  - `weekStart(new Date(2026,0,18,23,30))` = `new Date(2026,0,12)`; `weekStart(new Date(2026,0,19,0,0))` = `new Date(2026,0,19)` (Review Focus 2).
  - sessão em 18/01 23:30 conta em `done` com `now` = 18/01 23:59 e não conta com `now` = 19/01 08:00.
  - meta 3: semanas de 05/01 e 12/01 com 3 sessões cada, semana atual (19/01) com 1 → `{done:1, goal:3, streak:2}`; com 3 na atual → `streak: 3`; semana de 12/01 com 2 → `streak: 0`.
  - `loadWeeklyGoal`: sem valor e 4 treinos → 4; 0 treinos → 2; 9 treinos → 6; guardados `"abc"`, `"0"`, `"99"`, `"{"` → padrão (Review Focus 3); `saveWeeklyGoal("u-1", 5)` → `loadWeeklyGoal("u-1", 3) === 5` e `loadWeeklyGoal("u-2", 3) === 3`.
- [ ] **Step 2:** `npx vitest run weekly` (em `frontend`) → FAIL.
- [ ] **Step 3:** Implementar `weekly.ts`.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit por path: "meta da semana e sequência".

### Task 4: Tela "Montar plano pronto"

**Files:**

- Create: `frontend/src/screens/PlanBuilder.tsx`
- Modify: `frontend/src/App.tsx` (view `{ name: "plan" }`, prop `userId?: string`), `frontend/src/Root.tsx` (passa `userId={phase.user.id}`), `frontend/src/screens/WorkoutList.tsx` (botão "Montar plano pronto", prop `onPlan`), `frontend/src/screens/Home.tsx` (sem treinos: chamada "Monte seu plano" com botão, prop `onPlan`), `frontend/src/styles.css`
- Test: `frontend/tests/plan-builder.test.tsx`

**Interfaces:**

- Consumes: `buildPlan`, `PlanDays` (Task 2); `saveWeeklyGoal` (Task 3).
- Produces: `PlanBuilder({ userId, onDone }: { userId: string | null; onDone: () => void })`.

Comportamento: pergunta "Quantos dias por semana você treina?" com opções 2, 3, 4, 5 (botões de rádio, padrão 3); prévia lista cada treino (nome + exercícios); botão "Criar plano" despacha `saveWorkout` para cada treino (ids com `crypto.randomUUID()`), grava `saveWeeklyGoal(userId, days)` e chama `onDone` (App vai para a lista). "Cancelar" volta sem criar. Treinos existentes ficam.

- [ ] **Step 1: Testes que falham:**
  - escolher 4 dias → prévia mostra `Treino A —` a `Treino D —` e não `Treino E —`.
  - "Criar plano" com `onAction` espião no `StoreProvider` → 3 ações `saveWorkout` (padrão 3 dias) e `onDone` chamado; `loadWeeklyGoal(null, 0) === 3` (Review Focus 4).
  - estado com 1 treino existente → depois de criar, o estado tem 4 treinos.
  - "Cancelar" → nenhuma ação, `onDone` chamado.
  - (via `App`) lista de treinos tem botão "Montar plano pronto" que abre a tela; Início sem treinos mostra "Monte seu plano".
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test`, `npm run lint`, `npm run typecheck` → PASS.
- [ ] **Step 5:** Commit por path: "montar plano pronto".

### Task 5: Cartão "Meta da semana" na Início

**Files:**

- Modify: `frontend/src/screens/Home.tsx` (prop `userId?: string | null`), `frontend/src/App.tsx` (repassa `userId`), `frontend/src/styles.css`
- Test: `frontend/tests/home.test.tsx`

**Interfaces:**

- Consumes: `weeklyProgress`, `loadWeeklyGoal`, `saveWeeklyGoal` (Task 3).

Cartão novo (o "Sessões na semana" atual fica): título "Meta da semana"; texto `${done} de ${goal} treinos`; `<progress value={done} max={goal}>`; quando `done >= goal`: "Meta cumprida! 💪"; linha `Sequência: ${streak} semana(s) cumprindo a meta` (com `streak` 0: "Cumpra a meta desta semana para começar uma sequência."); botão "Mudar meta" abre um campo numérico (1–7) com "Salvar".

- [ ] **Step 1: Testes que falham** (estado de `sampleState()`, `FIXED_NOW` = sábado 10/01/2026): mostra `de 3 treinos` quando a meta guardada é 3; com sessões suficientes na semana mostra "Meta cumprida!"; "Mudar meta" → 4 → "Salvar" mostra `de 4 treinos` e `loadWeeklyGoal(null, 0) === 4`.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test`, `npm run lint`, `npm run typecheck` → PASS.
- [ ] **Step 5:** Commit por path: "cartão da meta da semana".

### Task 6: Trocar exercício (editor e sessão)

**Files:**

- Create: `frontend/src/screens/SwapExercise.tsx`
- Modify: `frontend/src/screens/WorkoutEditor.tsx`, `frontend/src/screens/WorkoutSession.tsx`, `frontend/src/styles.css`
- Test: `frontend/tests/swap.test.tsx`

**Interfaces:**

- Consumes: `alternativesFor`, `MUSCLE_GROUPS` (Task 1).
- Produces: `SwapExercise({ exerciseId, exclude, label, onPick }: { exerciseId: string; exclude: readonly string[]; label: string; onPick: (id: string) => void })` — botão `label` abre lista de botões "Usar ${nome}"; "Fechar" esconde.

Editor: cada linha ganha `SwapExercise label="Trocar"`; escolher troca o `exerciseId` da linha e zera a carga ("0"); `exclude` = ids das outras linhas. O `<select>` passa a usar `<optgroup label={grupo}>` por `MUSCLE_GROUPS`.
Sessão: cada exercício ganha `SwapExercise label="Trocar só hoje"`; a lista da sessão vira estado local; trocar substitui o item (mesmas séries/repetições, carga 0) e recria as linhas do rascunho; `finishRun` grava o novo `exerciseId`; nenhum `saveWorkout` é despachado; `exclude` = ids da sessão.

- [ ] **Step 1: Testes que falham:**
  - editor do treino A (supino + crucifixo): "Trocar" no supino lista alternativas de Peito **sem** "Crucifixo" (Review Focus 1); "Usar Supino com halteres" (ou a 1ª alternativa) troca a linha e a carga fica 0.
  - o select de exercício tem um `group` "Costas".
  - sessão do treino A: "Trocar só hoje" no supino → escolher alternativa → o grupo do exercício novo aparece; finalizar a sessão despacha `finishRun` com o novo `exerciseId` e nenhuma ação `saveWorkout`.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test`, `npm run lint`, `npm run typecheck` → PASS.
- [ ] **Step 5:** Commit por path: "trocar exercício no editor e só hoje na sessão".

## Fechamento

- `npm run build -w @gymeasy/frontend` → OK.
- Validação manual em `http://localhost:3000` (servidor da parte 1): montar plano de 3 dias, trocar um exercício no editor, "trocar só hoje" numa sessão, ver a meta subir.
