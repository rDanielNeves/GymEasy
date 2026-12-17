# Músculos detalhados Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o boneco de 8 grupos por um boneco anatômico de 36 músculos, com séries por músculo (principal 1, secundário ½) e um painel educativo ao tocar.

**Architecture:** Os músculos e o mapa exercício → músculos ficam em `@gymeasy/shared` (`muscles.ts`), sem mudar `Exercise`. O frontend calcula séries por músculo em `state/muscles.ts` com a mesma régua de `bodymap.ts`. O desenho (formas do esboço aprovado) fica em `screens/body-shapes.ts`; `BodyFigure.tsx` o pinta; `BodyMapCard.tsx` ganha o painel e a lista recolhível.

**Tech Stack:** TypeScript, React 19, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-17-musculos-detalhados-design.md`

## Global Constraints

- Banco e API não mudam. Os 8 `MUSCLE_GROUPS` e a lista de grupos, o resumo e a retrospectiva continuam como estão.
- Régua por músculo: `levelFor`/`percentOf` de `bodymap.ts` (meta 10, faixa 10–20), sobre o total arredondado.
- Principal conta 1 série, secundário ½. Ideal usa o fator meta ÷ número de treinos.
- Textos em português do Brasil; nomes e funções dos músculos como no esboço.
- Sem dependências novas. Prettier/lint/typecheck limpos (checar com o conteúdo LF, como no CI).

## Review Focus

- Exercício fora do catálogo ou sem mapa num treino/sessão antigo: deve ser ignorado, sem quebrar.
- Tocar no lado espelhado do boneco seleciona o mesmo músculo; tocar de novo tira a seleção.
- Trocar Real/Ideal com um músculo selecionado: o painel mostra os números do modo novo.
- Leitor de tela: 36 botões nomeados (não 72); o lado espelhado fica `aria-hidden`.
- Músculo sem exercício (esternocleidomastoideo, tibial): painel mostra a nota, não uma lista vazia.

---

### Task 1: Músculos e catálogo (shared)

**Files:**

- Create: `shared/src/muscles.ts`; Modify: `shared/src/catalog.ts`, `shared/src/index.ts`
- Test: `shared/tests/muscles.test.ts`, `shared/tests/catalog.test.ts`

**Interfaces:**

- Produces: `type MuscleId` (união dos 36 ids do esboço: ecm, trapsup, trapmed, trapinf, deltant, deltlat, deltpost, peitclav, peitest, serratil, infra, redondo, dorsal, lombar, biceps, braquial, tricepslong, tricepslat, braquiorr, flexores, extensores, reto, obliquo, glutmed, glutmax, tfl, sartorio, adutores, retofem, vastolat, vastomed, bicfem, semit, tibial, gastro, soleo); `interface Muscle { id; name; fn; note?: string }`; `MUSCLES: readonly Muscle[]`; `EXERCISE_MUSCLES: Readonly<Record<string, { primary: readonly MuscleId[]; secondary: readonly MuscleId[] }>>`; `musclesOf(exerciseId): {primary, secondary} | undefined`; `exercisesForMuscle(muscleId): { primary: Exercise[]; secondary: Exercise[] }`.

- [ ] Step 1: testes que falham: 36 músculos com ids únicos; todo exercício do catálogo tem mapa com ≥1 principal; nenhum músculo repetido entre principal e secundário; todo id citado existe; `musclesOf("supino")` = principal `peitest`, secundários incluem `deltant` e `tricepslat`; `ecm` e `tibial` têm `note` e nenhum exercício; todo outro músculo tem ≥1 exercício principal; os 9 exercícios novos do spec existem com o grupo do spec (`panturrilha-sentada`, `panturrilha-leg-press`, `cadeira-adutora`, `agachamento-sumo`, `hiperextensao`, `rosca-punho`, `rosca-inversa`, `rotacao-externa`, `prancha-lateral`).
- [ ] Step 2: `npm test -w shared` → FAIL (módulo inexistente).
- [ ] Step 3: implementar. Ruling previsto: o teste "5 a 8 exercícios por grupo" passa a "5 a 12" (o spec põe 4 novos em Pernas).
- [ ] Step 4: `npm test -w shared` → PASS; commit.

### Task 2: Séries por músculo (frontend/state)

**Files:** Create `frontend/src/state/muscles.ts`; Test `frontend/tests/muscles.test.ts`

**Interfaces:**

- Consumes: Task 1.
- Produces: `interface MuscleStatus { muscle: MuscleId; sets: number; percent: number; level: Level }`; `idealMuscles(workouts, weeklyGoal): MuscleStatus[]`; `realMuscles(runs, now): MuscleStatus[]` (mesma janela de segunda a domingo e regra `reps > 0` de `realWeek`); ambos devolvem os 36 na ordem de `MUSCLES`.

- [ ] Step 1: testes que falham: um treino com Supino reto 4 séries e meta igual ao nº de treinos → `peitest` 4, `deltant` 2, `tricepslat` 2; meta 2 com 1 treino dobra; Real conta só séries com reps > 0 da semana; exercício desconhecido é ignorado; arredondamento 2.5 → 3 e nível sobre o arredondado.
- [ ] Step 2: `npm test -w frontend -- muscles` → FAIL.
- [ ] Step 3: implementar reaproveitando `levelFor`, `percentOf` e `weekStart`.
- [ ] Step 4: PASS; commit.

### Task 3: Boneco anatômico e painel (frontend/screens)

**Files:** Create `frontend/src/screens/body-shapes.ts`; Rewrite `frontend/src/screens/BodyFigure.tsx`; Modify `frontend/src/screens/BodyMapCard.tsx`, `frontend/src/styles.css`; Test `frontend/tests/body-map.test.tsx`

**Interfaces:**

- Consumes: Tasks 1–2.
- Produces: `BodyFigure({ statuses: MuscleStatus[]; selected: MuscleId | null; onSelect(id) })`; `describeMuscle(status): string` = `"<nome>: <n> séries, <p>%, <nível>"`.

- [ ] Step 1: testes que falham (mantendo os de grupos que seguem válidos; o de "destaca a linha do grupo" sai): o boneco tem 36 botões nomeados; tocar em "Peitoral maior, parte do meio e de baixo: 6 séries, 60%, abaixo" mostra o painel com o nome, a função e "Exercícios:" com Supino reto; tocar de novo volta a "Toque num músculo"; trocar para Ideal mantém o músculo e muda os números; "Todos os músculos" é um `<details>` fechado e seus botões selecionam; esternocleidomastoideo mostra a nota.
- [ ] Step 2: `npm test -w frontend -- body-map` → FAIL.
- [ ] Step 3: portar formas do esboço (BODY, FRONT, BACK; braços girados 12° em torno de (60,84); viewBox `-14 0 228 446`; frente e costas lado a lado); lado espelhado `aria-hidden`, clicável; Enter/Espaço selecionam; CSS com as variáveis de nível existentes.
- [ ] Step 4: suíte inteira do frontend, typecheck, lint, prettier (LF), build → limpos; captura de tela 390px conferida; commit.

## Fechamento

- `npm test` em shared, frontend e backend; `npm run typecheck`; `npm run lint`; prettier check nos arquivos tocados; `npm run build -w frontend`.
- Revisão final única do branch.
