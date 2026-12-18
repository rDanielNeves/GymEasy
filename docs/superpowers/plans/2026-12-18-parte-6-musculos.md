# Parte 6 — do boneco para o treino Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Faixa de séries por tamanho de músculo, dica do músculo mais atrás no plano e "Adicionar ao treino".

**Architecture:** O tamanho e a faixa ficam em `@gymeasy/shared` (`muscles.ts`). O frontend calcula níveis por faixa em `state/muscles.ts` e a sugestão (músculo, exercício, treino) e a edição do treino em `state/suggest.ts`, puro. A tela usa a ação `saveWorkout` já existente.

**Tech Stack:** TypeScript, React 19, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-18-parte-6-musculos-design.md`

## Global Constraints

- Banco e API não mudam; grupos seguem com 10–20 (`levelFor` inalterado para eles).
- Exercício adicionado: `{ plannedSets: 3, targetReps: 10, targetLoadKg: 0 }`, no fim do treino.
- Textos exatamente como no spec. Sem dependências novas. Prettier em todo arquivo alterado, `.md` inclusive.

## Review Focus

- Treino com exercício fora do catálogo: sugestão e adição não quebram.
- Adicionar o mesmo exercício duas vezes ao mesmo treino: a segunda não muda nada.
- Sem treinos: sem dica e sem botão de adicionar.
- Trocar de músculo com o formulário aberto: os padrões seguem o músculo novo.
- Músculo com nota (sem exercício próprio): nunca é sugerido.

---

### Task 1: Faixa por tamanho (shared + state/muscles)

**Files:** Modify `shared/src/muscles.ts`, `frontend/src/state/bodymap.ts`, `frontend/src/state/muscles.ts`; Test `shared/tests/muscles.test.ts`, `frontend/tests/muscles.test.ts`

**Interfaces:**

- Produces: `type MuscleSize = "large" | "medium" | "small"`; `Muscle.size`; `MUSCLE_RANGE: Record<MuscleSize, { target: number; max: number }>` = large 10/20, medium 6/12, small 4/8; `muscleRange(id)`; in bodymap `levelInRange(sets, target, max): Level` (levelFor usa 10/20); `MuscleStatus` ganha `target` e `max`; `percent` sobre `target`.

- [ ] Step 1: testes que falham: tamanhos do spec (amostra: peitest large, deltpost medium, infra small; os 36 têm tamanho); `levelInRange` nas bordas (0 none, 1 de 4 low, 2 de 4 below, 8 de 4/8 ok, 9 high); `idealMuscles` com 2 séries de Rotação externa e meta = nº de treinos → infra 2 séries, 50%, "below".
- [ ] Step 2: FAIL. Step 3: implementar. Step 4: PASS; commit.

### Task 2: Sugestão e adicionar (state/suggest)

**Files:** Create `frontend/src/state/suggest.ts`; Test `frontend/tests/suggest.test.ts`

**Interfaces:**

- Consumes: Task 1.
- Produces: `laggingMuscle(ideal: MuscleStatus[]): MuscleStatus | undefined`; `suggestedExercise(muscle, workouts): Exercise | undefined`; `suggestedWorkout(exercise, workouts, exercises): Workout | undefined`; `muscleTip(ideal, workouts, exercises): { status; exercise; workout; text } | undefined`; `withExercise(workout, exerciseId): Workout | null` (null se já está).

- [ ] Step 1: testes que falham para cada regra do spec (candidatos sem nota; menor %; empate na ordem; exercício fora dos treinos; treino com o grupo e menos séries; fallback de menos séries; os dois textos; `withExercise` acrescenta 3×10×0 no fim e devolve null para repetido; exercício fora do catálogo nos treinos não quebra).
- [ ] Step 2: FAIL. Step 3: implementar. Step 4: PASS; commit.

### Task 3: Tela (BodyMapCard)

**Files:** Modify `frontend/src/screens/BodyMapCard.tsx`, `frontend/src/styles.css`; Test `frontend/tests/body-map.test.tsx`

- [ ] Step 1: testes que falham: painel mostra "Faixa deste músculo: 4 a 8 séries" no infraespinhal; dica aparece com o texto do spec e o botão "Adicionar ao <treino>" adiciona (o treino passa a ter o exercício; confirmação aparece); "Adicionar ao treino" no painel abre Exercício e Treino com os padrões e adiciona; repetido mostra "já está"; sem treinos não há dica nem botão; músculo com nota não tem o botão; nova dica do card.
- [ ] Step 2: FAIL. Step 3: implementar (formulário reinicia ao trocar de músculo: `key` pelo músculo). Step 4: suíte, typecheck, lint, prettier (todos os arquivos), build, prévia em 390px; commit.

## Fechamento

Testes de shared, frontend e backend; typecheck; lint; prettier em todos os arquivos alterados (inclusive `.md`); build; revisão final única.
