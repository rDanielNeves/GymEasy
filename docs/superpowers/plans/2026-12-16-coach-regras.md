# Coach de regras — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cartão "Seu coach" na Início com até 3 observações (semana leve, cansaço, estagnação com trocas sugeridas, abaixo da meta, evolução), calculadas no aparelho.

**Architecture:** Funções puras em `frontend/src/state/coach.ts` leem `runs`/`workouts` e devolvem observações em ordem de prioridade; dispensas ficam em localStorage. Um componente `CoachCard` mostra e dispensa. Sem backend, sem dependência nova.

**Tech Stack:** TypeScript, React 19, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-16-coach-regras-design.md`

## Global Constraints

- Custo zero, offline, sem dependência nova, sem backend.
- Textos exatamente como no spec; números no formato pt-BR (`formatLoad` de `@gymeasy/shared` para kg).
- localStorage com prefixo `gymeasy.`, sempre em `try/catch`; JSON quebrado = vazio.
- Semana = `weekStart` de `state/weekly.ts`.
- Branch `feat/coach-regras`, criada a partir de `feat/planos-prontos`.
- Verificação: `npm test`, `npm run lint`, `npm run typecheck` na raiz.

## Review Focus

1. Séries com carga 0 (exercício de peso corporal ou trocado e não preenchido) → não geram estagnação nem evolução falsas. (Task 1)
2. O mesmo exercício em dois treinos diferentes → as sessões se somam numa só história. (Task 1)
3. Exercício abandonado há meses → nenhuma observação de estagnação ou abaixo da meta para ele (limites de 21/14 dias). (Task 1)
4. "Entendi" numa semana → a observação volta na semana seguinte se ainda valer; "Não mostrar de novo" nunca volta. (Task 2)
5. Histórico vazio ou só 1–3 sessões → mensagem de "registre mais treinos", sem erro. (Task 2)

---

### Task 1: Regras do coach (funções puras)

**Files:**

- Create: `frontend/src/state/coach.ts`
- Test: `frontend/tests/coach.test.ts`

**Interfaces:**

- Consumes: `weekStart` (`state/weekly.ts`); `isSessionMet`, `alternativesFor`, `EXERCISE_LIBRARY`, `formatLoad` (`@gymeasy/shared`); `toSessionRecords` não serve (é por treino) — montar os registros por `exerciseId` em todos os treinos.
- Produces:
  - `type CoachKind = "longStreak" | "fatigue" | "stagnation" | "belowTarget" | "progress"`
  - `interface CoachNote { readonly id: string; readonly kind: CoachKind; readonly text: string }` — `id` = `${kind}:${exerciseId}`; para `longStreak`/`fatigue`, `${kind}:geral`.
  - `sessionScore(sets: readonly SetRecord[]): number` — maior `loadKg * (1 + reps / 30)` com `loadKg > 0`; sem séries válidas → 0.
  - `coachNotes(runs: readonly WorkoutRun[], workouts: readonly Workout[], now: Date): CoachNote[]` — todas as que valem, na prioridade do spec (sem limitar a 3). Sessões com score 0 ficam fora das regras de estagnação e evolução.

- [ ] **Step 0:** `git switch -c feat/coach-regras`.
- [ ] **Step 1: Testes que falham** (helper que cria execuções com data, exercício, meta e séries; `now` fixo):
  - `sessionScore([{reps:10, loadKg:40}, {reps:5, loadKg:50}])` = `50 * (1 + 5/30)`; só carga 0 → `0`.
  - estagnação: supino com scores 100, 110, 110, 108, 109 (5 sessões, última há 3 dias) → nota `stagnation:supino` com texto contendo `sem evoluir há 3 sessões` e o nome de duas alternativas de Peito que **não** estão no treino; com a 5ª sessão melhor (120) → sem nota; com só 3 sessões → sem nota; com a última há 30 dias → sem nota (Review Focus 3).
  - mesmo exercício em dois treinos: 2 sessões no treino A + 2 no treino B, sem evolução → conta como 4 sessões (Review Focus 2).
  - carga 0: 5 sessões de flexão com carga 0 → nenhuma nota (Review Focus 1).
  - abaixo da meta: 2 últimas sessões de supino abaixo da meta (meta 40 kg) → `belowTarget:supino` com `Reduza para 36 kg`; supino e remada abaixo → uma só `fatigue:geral` citando os dois, e nenhuma `belowTarget`.
  - semana leve: treinos em 7 semanas seguidas → `longStreak:geral` com `7 semanas seguidas`; 6 semanas → sem nota.
  - evolução: melhor score 100 nos 28 dias anteriores e 110 nos últimos 28 → `progress:supino` com `+10%`; ganho de 4% → sem nota; só a maior evolução aparece.
  - prioridade: com `longStreak`, `stagnation` e `progress` valendo, a ordem é essa.
- [ ] **Step 2:** `npx vitest run coach` (em `frontend`) → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar `coach.ts`. Arredondar a carga reduzida a 0,5 kg; percentual de evolução arredondado ao inteiro.
- [ ] **Step 4:** → PASS; `npm run lint`, `npm run typecheck` → limpos.
- [ ] **Step 5:** Commit por path: "regras do coach".

### Task 2: Cartão "Seu coach" e dispensas

**Files:**

- Create: `frontend/src/screens/CoachCard.tsx`
- Modify: `frontend/src/state/coach.ts` (dispensas), `frontend/src/screens/Home.tsx`, `frontend/src/styles.css`
- Test: `frontend/tests/coach.test.ts` (dispensas), `frontend/tests/coach-card.test.tsx`

**Interfaces:**

- Consumes: `coachNotes`, `CoachNote` (Task 1).
- Produces:
  - `type Dismissals = Readonly<Record<string, string | null>>` — `id` → ISO da segunda-feira em que volta a aparecer, ou `null` (para sempre).
  - `loadDismissals(userId: string | null): Dismissals` — chave `gymeasy.coach.${userId ?? "local"}`.
  - `dismissNote(userId: string | null, id: string, forever: boolean, now: Date): void` — "Entendi" guarda a próxima segunda; "Não mostrar de novo" guarda `null`.
  - `visibleNotes(notes: readonly CoachNote[], dismissals: Dismissals, now: Date): CoachNote[]` — tira as dispensadas ainda válidas e limita a 3.
  - `CoachCard({ userId }: { userId: string | null })`.

- [ ] **Step 1: Testes que falham:**
  - `dismissNote(null, "stagnation:supino", false, segunda 12/01 10h)` → `visibleNotes` esconde a nota no domingo 18/01 e mostra na segunda 19/01 (Review Focus 4).
  - `forever: true` → escondida também meses depois.
  - JSON quebrado em `gymeasy.coach.local` → `loadDismissals` = `{}`.
  - `visibleNotes` com 5 notas → 3.
  - Tela: estado com estagnação de supino → cartão "Seu coach" mostra o texto; "Entendi" esconde; estado sem histórico → `Registre mais treinos` (Review Focus 5).
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Implementar dispensas e `CoachCard` (cartão na `summary-grid` da Início, depois de "Meta da semana"; cada nota com botões "Entendi" e "Não mostrar de novo"; estado local para esconder na hora).
- [ ] **Step 4:** `npm test`, `npm run lint`, `npm run typecheck` → PASS.
- [ ] **Step 5:** Commit por path: "cartão Seu coach na Início".

## Fechamento

- `npm run build -w @gymeasy/frontend` → OK.
- Revisão final da branch por um revisor.
