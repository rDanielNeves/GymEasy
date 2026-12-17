// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Home } from "../src/screens/Home.js";
import { renderWithStore, sampleState } from "./test-utils.js";

afterEach(() => {
  window.localStorage.clear();
});

// Estado de exemplo: Treino A (Peito, 6 séries) e Treino B (Pernas, 3 séries); meta padrão 2.
// Na semana de FIXED_NOW (sábado, 10/01) só a sessão de quinta conta: Peito com 6 séries.

function card() {
  return within(screen.getByRole("region", { name: "Seu corpo na semana" }));
}

describe("Seu corpo na semana", () => {
  it("abre no Real, com a linha do Peito e o planejado", () => {
    renderWithStore(<Home onStart={vi.fn()} />);
    expect(card().getByRole("button", { name: "Real" })).toHaveAttribute("aria-pressed", "true");
    expect(card().getByRole("button", { name: "Ideal" })).toHaveAttribute("aria-pressed", "false");
    expect(
      card().getByText("Peito · 6 séries · 60% · abaixo · de 6 planejadas"),
    ).toBeInTheDocument();
  });

  it("sem sessão na semana, abre no Ideal", () => {
    renderWithStore(<Home onStart={vi.fn()} />, { ...sampleState(), runs: [] });
    expect(card().getByRole("button", { name: "Ideal" })).toHaveAttribute("aria-pressed", "true");
  });

  it("o botão Ideal mostra o plano", async () => {
    const user = userEvent.setup();
    renderWithStore(<Home onStart={vi.fn()} />);
    await user.click(card().getByRole("button", { name: "Ideal" }));
    expect(card().getByText("Pernas · 3 séries · 30% · muito pouco")).toBeInTheDocument();
  });

  it("tocar no grupo do boneco destaca a linha dele", async () => {
    const user = userEvent.setup();
    renderWithStore(<Home onStart={vi.fn()} />);
    await user.click(card().getByRole("button", { name: "Peito: 6 séries, 60%, abaixo" }));
    expect(
      card()
        .getByText(/^Peito · 6 séries/)
        .closest("li"),
    ).toHaveClass("selected");
  });

  it("o botão leva a mudar o treino", async () => {
    const user = userEvent.setup();
    const onEditPlan = vi.fn();
    renderWithStore(<Home onStart={vi.fn()} onEditPlan={onEditPlan} />);
    await user.click(card().getByRole("button", { name: "Mude seu treino se precisar" }));
    expect(onEditPlan).toHaveBeenCalled();
  });

  it("mudar a meta da semana muda o Ideal", async () => {
    const user = userEvent.setup();
    renderWithStore(<Home onStart={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Mudar meta" }));
    const input = screen.getByLabelText("Treinos por semana");
    await user.clear(input);
    await user.type(input, "4");
    await user.click(screen.getByRole("button", { name: "Salvar meta" }));

    await user.click(card().getByRole("button", { name: "Ideal" }));
    expect(card().getByText("Peito · 12 séries · 120% · na faixa")).toBeInTheDocument();
  });

  it("sem treinos, o Ideal pede para montar um", async () => {
    const user = userEvent.setup();
    renderWithStore(<Home onStart={vi.fn()} />, { ...sampleState(), workouts: [], runs: [] });
    await user.click(card().getByRole("button", { name: "Ideal" }));
    expect(card().getByText("Monte um treino para ver o ideal.")).toBeInTheDocument();
  });
});
