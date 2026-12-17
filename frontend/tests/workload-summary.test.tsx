// @vitest-environment jsdom
import type { Workout } from "@gymeasy/shared";
import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WorkoutEditor } from "../src/screens/WorkoutEditor.js";
import { WorkoutList } from "../src/screens/WorkoutList.js";
import { renderWithStore, sampleState } from "./test-utils.js";

function workout(id: string, name: string, items: readonly [string, number][]): Workout {
  return {
    id,
    name,
    muscleGroup: "Peito",
    exercises: items.map(([exerciseId, plannedSets]) => ({
      exerciseId,
      plannedSets,
      targetReps: 12,
      targetLoadKg: 20,
    })),
  };
}

const A = workout("a", "Treino A", [
  ["supino-inclinado-halteres", 5],
  ["supino", 3],
  ["crucifixo", 4],
  ["elevacao-lateral", 4],
  ["desenvolvimento-maquina", 4],
  ["triceps-polia", 3],
  ["triceps-testa", 3],
  ["triceps-frances", 3],
]);
const D = workout("d", "Treino D", [["elevacao-lateral", 3]]);
const E = workout("e", "Treino E", [["triceps-testa", 3]]);

function renderList() {
  renderWithStore(<WorkoutList onStart={vi.fn()} onEdit={vi.fn()} onNew={vi.fn()} />, {
    ...sampleState(),
    workouts: [A, D, E],
  });
}

function cardOf(name: string): HTMLElement {
  const card = screen.getByText(name).closest("li");
  if (!card) throw new Error(`cartão de ${name} não encontrado`);
  return card;
}

describe("Treinos: tamanho de cada treino", () => {
  it("mostra exercícios, séries e minutos, e avisa o treino longo com a dica", () => {
    renderList();
    const card = within(cardOf("Treino A"));
    expect(card.getByText("8 exercícios · 29 séries · ~65 min")).toBeInTheDocument();
    expect(card.getByRole("note")).toHaveTextContent(
      'Treino longo (~65 min). Ombros e Tríceps já estão em "Treino D" e "Treino E".',
    );
  });

  it("treino curto não tem aviso, e usa o singular", () => {
    renderList();
    const card = within(cardOf("Treino D"));
    expect(card.getByText("1 exercício · 3 séries · ~5 min")).toBeInTheDocument();
    expect(card.queryByRole("note")).not.toBeInTheDocument();
  });
});

describe("Editor: tamanho ao vivo", () => {
  it("atualiza o resumo ao adicionar um exercício", async () => {
    const user = userEvent.setup();
    const treinoA = sampleState().workouts.find((item) => item.id === "treino-a");
    renderWithStore(<WorkoutEditor workout={treinoA} onDone={vi.fn()} />);

    expect(screen.getByText("2 exercícios · 6 séries · ~15 min")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Adicionar exercício" }));
    expect(screen.getByText("3 exercícios · 9 séries · ~20 min")).toBeInTheDocument();
  });
});
