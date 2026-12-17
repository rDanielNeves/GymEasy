# Equilíbrio do treino — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aviso de treino longo, bonecos Real/Ideal na Início e retrospectiva do mês, tudo calculado no aparelho.

**Architecture:** Três módulos de funções puras em `frontend/src/state/` (`workload.ts`, `bodymap.ts`, `retrospective.ts`), cada um com testes unitários, e componentes finos em `frontend/src/screens/` que leem o estado via `useStore()`. Sem mudança no backend, no banco ou em dependências.

**Tech Stack:** React 19 + TypeScript, Vitest + Testing Library (jsdom), CSS em `frontend/src/styles.css`, SVG inline.

**Spec:** `docs/superpowers/specs/2026-12-17-equilibrio-do-treino-design.md`

## Global Constraints

- Custo zero, offline: só `state.workouts`, `state.runs`, `state.exercises` e a meta da semana (`loadWeeklyGoal`).
- Grupos: os 8 de `MUSCLE_GROUPS` (`@gymeasy/shared`), nessa ordem quando não houver outra.
- Régua semanal: meta 10 séries, faixa 10–20. `% = Math.round(séries / 10 * 100)`. Níveis: 0 → `none` "sem treino"; 1–4 → `low` "muito pouco"; 5–9 → `below` "abaixo"; 10–20 → `ok` "na faixa"; >20 → `high` "demais".
- Semana: segunda 00:00 a domingo 23:59 local (`weekStart` de `state/weekly.ts`).
- Cor nunca sozinha: todo grupo tem texto com séries, % e rótulo.
- Textos em português do Brasil; telas pensadas para 390px.
- Formatação: CI roda prettier sobre LF. Conferir com `git show :<arquivo> | npx prettier --stdin-filepath <arquivo> --check`. Nunca rodar `prettier --write` em pastas inteiras (reescreve fim de linha de arquivos não tocados).
- Testes: `cd frontend && npx vitest run <arquivo>`; tudo: `npm test`, `npm run typecheck`, `npm run lint` na raiz.

## Review Focus

1. Treino com exercício fora do catálogo (id desconhecido): é ignorado nas contas, sem quebrar. → teste na Task 1 e na Task 3.
2. Meta da semana maior que o número de treinos (meta 6, 2 treinos): o ideal multiplica (fator 3), sem arredondar o fator. → teste na Task 3.
3. Sessão com séries de 0 repetições: essas séries não contam no real. → teste na Task 3.
4. Virada de semana: sessão no domingo 23:30 conta na semana dela; na segunda 00:10 já é a semana nova. → teste na Task 3.
5. Mês sem plano (treinos apagados): ideal 0 → `percent: null`, sem divisão por zero; a dica não cita grupo sem plano. → teste na Task 5.

---

### Task 1: Carga do treino e dica de divisão (`workload.ts`)

**Files:**

- Create: `frontend/src/state/workload.ts`
- Test: `frontend/tests/workload.test.ts`

**Interfaces:**

- Produces:
  - `SECONDS_PER_SET = 130` (40 s de execução + 90 s de descanso), `LONG_WORKOUT_MINUTES = 60`
  - `interface WorkoutLoad { exercises: number; sets: number; minutes: number; groups: string[] }`. `groups` é a lista de grupos do treino, do que tem mais séries para o que tem menos (empate: ordem de `MUSCLE_GROUPS`).
  - `workoutLoad(workout: Workout, exercises: readonly Exercise[]): WorkoutLoad`. `minutes = Math.round(sets * 130 / 60 / 5) * 5`.
  - `splitTip(workout: Workout, others: readonly Workout[], exercises: readonly Exercise[]): string | null`. Devolve `null` se `minutes <= 60`.
  - `joinPt(items: readonly string[]): string`. Exemplo: `["a","b","c"]` → `"a, b e c"`.

- [ ] **Step 1: Write the failing tests.** Use uma fixture que reproduz o Treino A do Daniel: supino-inclinado-halteres 5, supino 3, crucifixo 4 (Peito); elevacao-lateral 4, desenvolvimento-maquina 4 (Ombros); triceps-polia 3, triceps-testa 3, triceps-frances 3 (Tríceps). Outros treinos: `D` com elevacao-lateral e `E` com triceps-testa.
  - `workoutLoad` → `{ exercises: 8, sets: 29, minutes: 65, groups: ["Peito", "Tríceps", "Ombros"] }`
  - Regra 1: `splitTip(A, [D, E])` → `'Ombros e Tríceps já estão em "D" e "E". Sem eles, este treino cai para 12 séries, ~25 min.'` (grupos na ordem de `MUSCLE_GROUPS`; nomes dos outros treinos entre aspas, sem repetir).
  - Regra 2: `splitTip(A, [])` → `"Divida em dois: Peito num dia, Tríceps e Ombros em outro."`
  - Regra 3: treino só de Peito com 4 exercícios de 8 séries (32 séries, ~70 min) → `"Reduza para 3 séries por exercício: fica com 12 séries, ~25 min."`
  - Regra 1 não se aplica se todos os grupos do treino estiverem em outros treinos (sobraria zero). Nesse caso cai na regra 2 ou 3.
  - Um treino de 12 séries → `null`.
  - Review Focus 1: um exercício com id desconhecido não conta em `sets` nem em `groups`, mas conta em `exercises`.
- [ ] **Step 2:** Rode `npx vitest run tests/workload.test.ts` e confira que FALHA (módulo inexistente).
- [ ] **Step 3:** Implemente `workload.ts` com as assinaturas acima. Na regra 1, os "outros" são os treinos com `id` diferente do treino analisado.
- [ ] **Step 4:** Rode o teste e confira que PASSA.
- [ ] **Step 5:** Commit: `git add frontend/src/state/workload.ts frontend/tests/workload.test.ts && git commit -m "carga do treino e dica de divisão"`.

### Task 2: Resumo e aviso em Treinos e no editor

**Files:**

- Create: `frontend/src/screens/WorkloadSummary.tsx`
- Modify: `frontend/src/screens/WorkoutList.tsx`, `frontend/src/screens/WorkoutEditor.tsx`, `frontend/src/styles.css`
- Test: `frontend/tests/workload-summary.test.tsx`

**Interfaces:**

- Consumes: `workoutLoad`, `splitTip` (Task 1); `useStore()` → `state.workouts`, `state.exercises`.
- Produces: `WorkloadSummary({ workout }: { workout: Workout })`. Mostra `<p className="hint">8 exercícios · 29 séries · ~65 min</p>` (singular: "1 exercício", "1 série"). Se `minutes > 60`, mostra também `<p className="warning" role="note">Treino longo (~65 min). {dica}</p>`.

- [ ] **Step 1: Write the failing tests** com `renderWithStore` e um estado contendo os treinos A, D e E da Task 1:
  - O cartão do Treino A em `WorkoutList` mostra o texto "8 exercícios · 29 séries · ~65 min" e uma nota com "Treino longo (~65 min)".
  - Um treino curto não tem nota.
  - No `WorkoutEditor`, ao adicionar um exercício o resumo muda na hora: usa o rascunho atual, não o treino salvo.
- [ ] **Step 2:** Rode e confira que falha.
- [ ] **Step 3:** Implemente o componente.
  - Inclua-o no cartão de cada treino em `WorkoutList` e no `WorkoutEditor`, abaixo da lista de exercícios.
  - No editor, monte um `Workout` a partir do estado do rascunho, com o `id` do treino em edição para ele não se comparar consigo mesmo.
  - CSS `.warning`: borda esquerda 3px `#ff8a00` e fundo `var(--surface-raised)`, no mesmo padrão de `.link-box`.
- [ ] **Step 4:** Rode este teste e também `tests/editor.test.tsx` e `tests/plan-builder.test.tsx`; tudo passa.
- [ ] **Step 5:** Commit.

### Task 3: Séries por grupo na semana, real e ideal (`bodymap.ts`)

**Files:**

- Create: `frontend/src/state/bodymap.ts`
- Test: `frontend/tests/bodymap.test.ts`

**Interfaces:**

- Consumes: `weekStart` (`state/weekly.ts`), `MUSCLE_GROUPS`.
- Produces:
  - `WEEKLY_TARGET_SETS = 10`, `WEEKLY_MAX_SETS = 20`
  - `type Level = "none" | "low" | "below" | "ok" | "high"`; `LEVEL_LABEL: Record<Level, string>`, com os rótulos de Global Constraints
  - `levelFor(sets: number): Level`; `percentOf(sets: number): number`
  - `interface GroupStatus { group: string; sets: number; percent: number; level: Level }`. `sets` já vem arredondado para inteiro, e o nível e o % são calculados sobre ele.
  - `idealSetsByGroup(workouts, exercises, weeklyGoal): Map<string, number>`. Não arredonda. Fator `weeklyGoal / workouts.length`; com 0 treinos, mapa vazio.
  - `idealWeek(workouts, exercises, weeklyGoal): GroupStatus[]`. Sempre os 8 grupos, na ordem de `MUSCLE_GROUPS`.
  - `realWeek(runs, exercises, now: Date): GroupStatus[]`. Séries com `reps > 0` de sessões com `startedAt` em `[weekStart(now), +7 dias)`; os 8 grupos.
  - `bySets(list: readonly GroupStatus[]): GroupStatus[]`. Do menor para o maior número de séries; empate na ordem de `MUSCLE_GROUPS`.
  - `summaryLine(list: readonly GroupStatus[]): string`. Se algum grupo estiver em `high`, usa o de mais séries: `"Ombros passou da faixa: 21 séries (210%)."`. Senão, se algum estiver abaixo de 10, usa o de menos séries: `"Abdômen está abaixo: 6 séries (60%)."`. Senão: `"Todos os grupos na faixa. Boa!"`.

- [ ] **Step 1: Write the failing tests:**
  - `levelFor`: 0→none, 4→low, 5→below, 9→below, 10→ok, 20→ok, 21→high. `percentOf(21) === 210`.
  - `idealWeek` com os 5 treinos do Daniel e meta 5 → Ombros 21/210%/high, Costas 19, Tríceps 19, Pernas 14, Peito 12, Bíceps 9/below, Glúteos 8, Abdômen 6. Use os exercícios e as séries da tabela da conversa: B = puxada-frente 4, remada 4, remada-baixa 4, remada-unilateral 4, pullover-polia 3; C = agachamento 4, leg-press 4, stiff 4, elevacao-pelvica 4, cadeira-extensora 3, mesa-flexora 3; D = desenvolvimento-halteres 4, elevacao-lateral 3, elevacao-frontal 3, crucifixo-invertido 3, abdominal-polia 3, prancha 3; E = rosca-barra 3, rosca-martelo 3, rosca-scott 3, triceps-corda 3, triceps-testa 3, mergulho 4.
  - Review Focus 2: meta 6 com 2 treinos (Peito 4 séries, Costas 3) → Peito 12, Costas 9.
  - Review Focus 3: uma sessão com 3 séries, sendo uma de 0 repetições → conta 2.
  - Review Focus 4: com `now` numa quarta-feira, a sessão do domingo anterior às 23:30 (horário local) não conta e a de segunda às 00:10 conta. Monte as datas com `new Date(ano, mês, dia, h, m)`.
  - Review Focus 1: um exercício desconhecido em treino ou sessão é ignorado.
  - `summaryLine` nos três casos.
- [ ] **Step 2:** Rode e confira que falha.
- [ ] **Step 3:** Implemente.
- [ ] **Step 4:** Rode e confira que passa.
- [ ] **Step 5:** Commit.

### Task 4: Cartão "Seu corpo na semana" na Início

**Files:**

- Create: `frontend/src/screens/BodyFigure.tsx`, `frontend/src/screens/BodyMapCard.tsx`
- Modify: `frontend/src/screens/Home.tsx`, `frontend/src/screens/WeeklyGoalCard.tsx`, `frontend/src/App.tsx`, `frontend/src/styles.css`, `frontend/tests/home.test.tsx`
- Test: `frontend/tests/body-map.test.tsx`

**Interfaces:**

- Consumes: `idealWeek`, `realWeek`, `bySets`, `summaryLine`, `LEVEL_LABEL` (Task 3).
- Produces:
  - `BodyFigure({ statuses, selected, onSelect }: { statuses: readonly GroupStatus[]; selected: string | null; onSelect: (group: string) => void })`. SVG próprio (`viewBox` livre) com frente e costas lado a lado.
    - Frente: Ombros, Peito, Bíceps, Abdômen, Pernas. Costas: Costas, Tríceps, Glúteos, Pernas.
    - Cada região é um `<g role="button" tabIndex={0}>` com `aria-label` no formato "Peito: 12 séries, 120%, na faixa" e classe `level-<level>`. Ela reage a clique e às teclas Enter/Espaço.
    - A região selecionada ganha contorno.
  - `BodyMapCard({ weeklyGoal, onEditPlan }: { weeklyGoal: number; onEditPlan?: () => void })`:
    - Título "Seu corpo na semana".
    - Dois botões lado a lado, "Real" e "Ideal", com `aria-pressed`. Abre no Real; abre no Ideal se `realWeek` estiver todo zerado.
    - Abaixo do boneco, a lista `bySets`, um `<li>` por grupo: "Ombros · 21 séries · 210% · demais". No Real, acrescenta " · de 21 planejadas" (o `sets` do ideal).
    - Tocar numa região destaca a linha da lista com a classe `selected`.
    - Depois, a `summaryLine` e o botão "Mude seu treino se precisar", que chama `onEditPlan`.
    - Sem treinos, o Ideal mostra "Monte um treino para ver o ideal."
  - `WeeklyGoalCard` passa a receber `goal: number` e `onGoalChange: (goal: number) => void`. O estado da meta sobe para `Home`, que continua chamando `loadWeeklyGoal` e `saveWeeklyGoal`, e o mesmo valor vai para o `BodyMapCard`.
  - `Home` ganha a prop opcional `onEditPlan?: () => void`. `App` passa `() => { goTo("list"); }`.
  - O cartão "Volume por grupo" sai da Início (ver spec), e `volumeByGroup` continua existindo se outro arquivo usá-lo.

- [ ] **Step 1: Write the failing tests** com `renderWithStore` e `sampleState()`:
  - Mostra "Seu corpo na semana" e os botões "Real" e "Ideal"; o Real está com `aria-pressed="true"` quando há sessões na semana de `FIXED_NOW`.
  - Clicar em "Ideal" troca a lista para os números do plano.
  - Clicar na região "Peito…" do boneco marca a linha do Peito como `selected`.
  - "Mude seu treino se precisar" chama `onEditPlan`.
  - Mudar a meta no `WeeklyGoalCard` muda os números do Ideal.
  - Em `home.test.tsx`, troque o teste "soma o volume por grupo muscular" por um que confere a linha do Peito no Real. Os outros testes da Início continuam passando.
- [ ] **Step 2:** Rode e confira que falha.
- [ ] **Step 3:** Implemente.
  - Cores no CSS: `--level-none: #3a3a3a; --level-low: #e10600; --level-below: #f5b700; --level-ok: #22c55e; --level-high: #ff8a00`.
  - Os botões Real/Ideal seguem o estilo de `button.secondary`; o pressionado usa `var(--accent)`.
- [ ] **Step 4:** Rode `npx vitest run` (frontend inteiro) e confira que passa.
- [ ] **Step 5:** Commit.

### Task 5: Retrospectiva do mês (`retrospective.ts`)

**Files:**

- Create: `frontend/src/state/retrospective.ts`
- Test: `frontend/tests/retrospective.test.ts`

**Interfaces:**

- Consumes: `idealSetsByGroup` (Task 3).
- Produces:
  - `interface GroupReview { group: string; real: number; ideal: number; percent: number | null }`, com `ideal` arredondado e `percent = ideal > 0 ? Math.round(real / idealNãoArredondado * 100) : null`.
  - `interface MonthReview { key: string /* "2026-11" */; label: string /* "novembro de 2026" */; sessions: number; expectedSessions: number; groups: GroupReview[]; top: string[]; bottom: string[]; tip: string }`.
    - `expectedSessions = Math.round(goal * diasDoMês / 7)`.
    - O ideal do mês é o ideal semanal × dias ÷ 7.
    - `top` e `bottom` trazem até 2 grupos com `percent` não nulo, o maior e o menor.
  - `reviewMonth(runs, workouts, exercises, weeklyGoal, year: number, month: number /* 0–11 */): MonthReview`. Conta as séries com `reps > 0` das sessões do mês (horário local).
  - `pastReviews(runs, workouts, exercises, weeklyGoal, now: Date): MonthReview[]`. Meses anteriores ao mês de `now` com pelo menos uma sessão, do mais recente para o mais antigo.
  - `reviewForHome(runs, workouts, exercises, weeklyGoal, now, dismissedKey: string | null): MonthReview | null`. Devolve a revisão do mês anterior se `now.getDate() <= 7`, se aquele mês tem sessão e se `key !== dismissedKey`; senão, `null`.
  - `loadRetroDismissed(userId: string | null): string | null` e `dismissRetro(userId: string | null, key: string): void`, guardados em `localStorage` na chave `gymeasy.retroDismissed.<userId ?? "local">`, com try/catch como em `weekly.ts`.
  - Dica: a primeira regra que se aplicar, com estes textos exatos:
    1. `sessions < 0.7 * expectedSessions` → `` `Você fez ${s} de ${e} treinos esperados. Tente manter ${goal} por semana: a frequência pesa mais que qualquer ajuste.` ``
    2. Um grupo com `percent < 70` (o menor) → `` `${g} ficou em ${p}% do plano. Priorize no próximo mês e não pule o ${nomeDoExercício}.` ``. O exercício é o primeiro desse grupo no plano, na ordem dos treinos e das posições.
    3. Um grupo com `percent > 130` (o maior) → `` `${g} passou do plano (${p}%). Alivie um pouco para recuperar melhor.` ``
    4. Caso contrário → `` `Mês equilibrado! Destaque para ${melhor} (${p}% do plano).` ``

- [ ] **Step 1: Write the failing tests:**
  - Novembro/2026 (30 dias) com meta 5 → `expectedSessions` 21. Com 10 sessões, cai na regra 1.
  - Com frequência ok e Glúteos em 60%, cai na regra 2 e cita "Stiff".
  - Com um grupo em 150%, cai na regra 3; com tudo equilibrado, na regra 4.
  - `label` é "novembro de 2026".
  - Review Focus 5: com `workouts` vazio, todo `percent` é `null`, `top` e `bottom` ficam vazios e a dica é a regra 1 ou a 4, sem citar grupo; não pode aparecer `NaN` nem `Infinity`.
  - `reviewForHome`: em 2026-12-05 devolve novembro; em 2026-12-08, `null`; com `dismissedKey "2026-11"`, `null`; com novembro sem sessão, `null`.
  - `pastReviews` em 2026-12-17 ignora dezembro e lista novembro antes de outubro.
- [ ] **Step 2:** Rode e confira que falha.
- [ ] **Step 3:** Implemente. Para o `label`, use `toLocaleDateString("pt-BR", { month: "long", year: "numeric" })`.
- [ ] **Step 4:** Rode e confira que passa.
- [ ] **Step 5:** Commit.

### Task 6: Cartão da retrospectiva na Início e seção no Histórico

**Files:**

- Create: `frontend/src/screens/RetrospectiveCard.tsx`
- Modify: `frontend/src/screens/Home.tsx`, `frontend/src/screens/History.tsx`, `frontend/src/App.tsx`
- Test: `frontend/tests/retrospective-card.test.tsx`

**Interfaces:**

- Consumes: `reviewForHome`, `pastReviews`, `loadRetroDismissed`, `dismissRetro` (Task 5); a meta da semana que a `Home` já tem (Task 4).
- Produces:
  - `RetrospectiveCard({ review, onDismiss }: { review: MonthReview; onDismiss?: () => void })`, com:
    - título "Seu mês de {label}";
    - "{sessions} de {expectedSessions} treinos";
    - "Mais treinados: …" e "Menos treinados: …", cada grupo com o seu %; a linha some se a lista estiver vazia;
    - a dica;
    - o botão "Dispensar", só se houver `onDismiss`.
  - `History` ganha a prop `userId?: string | null`, e `App` passa a dele. No fim da tela entra a seção "Retrospectivas" com um `RetrospectiveCard` (sem dispensar) por mês de `pastReviews`. Sem meses, a seção não aparece.
  - Na `Home`, o cartão vai antes do `BodyMapCard` quando `reviewForHome` devolve uma revisão. "Dispensar" grava a dispensa e esconde o cartão.

- [ ] **Step 1: Write the failing tests:**
  - A Início, com `now` em 2026-12-03 e sessões em novembro, mostra "Seu mês de novembro de 2026". "Dispensar" esconde o cartão e ele não volta ao montar a Início de novo.
  - Com `now` em 2026-12-10, o cartão não aparece.
  - O Histórico lista "Seu mês de novembro de 2026" e "Seu mês de outubro de 2026", nessa ordem.
  - Use o mecanismo de `now` do `renderWithStore`/`StoreProvider`; confira em `tests/test-utils.tsx` como `FIXED_NOW` é injetado.
- [ ] **Step 2:** Rode e confira que falha.
- [ ] **Step 3:** Implemente.
- [ ] **Step 4:** Rode e confira que passa.
- [ ] **Step 5:** Commit.

### Task 7: Verificação final

- [ ] `npm run typecheck`, `npm run lint` e `npm test` na raiz: tudo passa.
- [ ] Formatação de cada arquivo alterado conferida com o comando de Global Constraints.
- [ ] `npm run build -w @gymeasy/frontend`. Depois, capturas de tela em 390px da Início (Real e Ideal), de Treinos com o aviso e do Histórico com uma retrospectiva, para o Daniel ver antes de publicar.
- [ ] Publicar só com a aprovação do Daniel (push na `main` = deploy). Não há migração nesta parte.
