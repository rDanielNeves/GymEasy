// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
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

  it("o boneco tem um botão por músculo, 36 ao todo", () => {
    renderWithStore(<Home onStart={vi.fn()} />);
    const figure = card().getByRole("group", { name: "Boneco de frente e de costas" });
    expect(within(figure).getAllByRole("button")).toHaveLength(36);
  });

  it("tocar num músculo mostra nome, função, séries e exercícios; tocar de novo limpa", async () => {
    const user = userEvent.setup();
    renderWithStore(<Home onStart={vi.fn()} />);
    expect(card().getByText("Toque num músculo")).toBeInTheDocument();
    const peito = card().getByRole("button", {
      name: "Peitoral maior, parte do meio e de baixo: 6 séries, 60%, abaixo",
    });
    await user.click(peito);
    const panel = within(card().getByRole("status"));
    expect(
      panel.getByRole("heading", { name: "Peitoral maior, parte do meio e de baixo" }),
    ).toBeInTheDocument();
    expect(
      panel.getByText("Empurra o braço à frente e o fecha sobre o peito."),
    ).toBeInTheDocument();
    expect(panel.getByText("Nesta semana: 6 séries · 60% · abaixo")).toBeInTheDocument();
    expect(
      panel.getByText(
        "Exercícios: Supino reto, Crucifixo, Supino reto com halteres, Supino na máquina, Crossover na polia e mais 1",
      ),
    ).toBeInTheDocument();
    expect(document.querySelectorAll(".muscle-outline")).toHaveLength(2);
    expect(peito).toHaveAttribute("aria-pressed", "true");

    await user.click(peito);
    expect(card().getByText("Toque num músculo")).toBeInTheDocument();
  });

  it("a lista de todos os músculos fica recolhida e seleciona o músculo", async () => {
    const user = userEvent.setup();
    renderWithStore(<Home onStart={vi.fn()} />);
    const details = card().getByText("Todos os músculos (36)").closest("details");
    expect(details).not.toHaveAttribute("open");
    await user.click(card().getByText("Todos os músculos (36)"));
    await user.click(
      within(details as HTMLElement).getByRole("button", { name: "Sóleo (panturrilha)" }),
    );
    expect(
      within(card().getByRole("status")).getByRole("heading", { name: "Sóleo (panturrilha)" }),
    ).toBeInTheDocument();
  });

  it("trocar para Ideal mantém o músculo e mostra os números do plano", async () => {
    const user = userEvent.setup();
    renderWithStore(<Home onStart={vi.fn()} />);
    await user.click(card().getByText("Todos os músculos (36)"));
    await user.click(card().getByRole("button", { name: "Reto femoral (quadríceps)" }));
    expect(
      within(card().getByRole("status")).getByText("Nesta semana: 0 séries · 0% · sem treino"),
    ).toBeInTheDocument();
    await user.click(card().getByRole("button", { name: "Ideal" }));
    expect(
      within(card().getByRole("status")).getByText("No plano: 3 séries · 30% · muito pouco"),
    ).toBeInTheDocument();
  });

  it("músculo sem exercício próprio mostra a nota", async () => {
    const user = userEvent.setup();
    renderWithStore(<Home onStart={vi.fn()} />);
    await user.click(card().getByText("Todos os músculos (36)"));
    await user.click(card().getByRole("button", { name: "Esternocleidomastoideo" }));
    const panel = within(card().getByRole("status"));
    expect(panel.getByText("Não costuma ter exercício próprio na academia.")).toBeInTheDocument();
    expect(panel.queryByText(/^Exercícios:/)).not.toBeInTheDocument();
  });

  it("tocar no lado espelhado seleciona o mesmo músculo", () => {
    renderWithStore(<Home onStart={vi.fn()} />);
    const copies = document.querySelectorAll('path[aria-hidden="true"].muscle');
    const mirrored = [...copies].find((path) => path.getAttribute("d")?.startsWith("M65 81"));
    expect(mirrored).toBeDefined();
    fireEvent.click(mirrored as Element);
    expect(
      within(card().getByRole("status")).getByRole("heading", { name: "Deltoide anterior" }),
    ).toBeInTheDocument();
  });

  it("no teclado, o tronco vem antes dos braços", () => {
    renderWithStore(<Home onStart={vi.fn()} />);
    const figure = card().getByRole("group", { name: "Boneco de frente e de costas" });
    const names = within(figure)
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label") ?? "");
    expect(names[0]).toMatch(/^Esternocleidomastoideo:/);
    const first = (prefix: string) => names.findIndex((name) => name.startsWith(prefix));
    expect(first("Reto abdominal")).toBeLessThan(first("Bíceps braquial"));
  });

  it("a dica fala de grupo e de músculo", () => {
    renderWithStore(<Home onStart={vi.fn()} />);
    expect(
      card().getByText(/Faixa boa: 10 a 20 séries por grupo; cada músculo tem a sua\./),
    ).toBeInTheDocument();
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

describe("Do boneco para o treino", () => {
  type User = ReturnType<typeof userEvent.setup>;
  async function select(user: User, name: string) {
    await user.click(card().getByText("Todos os músculos (36)"));
    await user.click(card().getByRole("button", { name }));
  }

  it("o painel mostra a faixa do músculo", async () => {
    const user = userEvent.setup();
    renderWithStore(<Home onStart={vi.fn()} />);
    await select(user, "Infraespinhal");
    expect(
      within(card().getByRole("status")).getByText("Faixa deste músculo: 4 a 8 séries"),
    ).toBeInTheDocument();
  });

  it("a dica adiciona o exercício e passa para o próximo músculo", async () => {
    const user = userEvent.setup();
    renderWithStore(<Home onStart={vi.fn()} />);
    expect(
      card().getByText(/^Trapézio, parte de cima não aparece no plano\. Experimente Encolhimento/),
    ).toBeInTheDocument();
    await user.click(card().getByRole("button", { name: "Adicionar ao Treino B" }));
    expect(
      card().getByText(
        "Adicionado ao Treino B: 3 séries de 10. Ajuste a carga quando for treinar.",
      ),
    ).toBeInTheDocument();
    expect(card().queryByText(/^Trapézio, parte de cima não aparece/)).toBeNull();
  });

  it("no painel, escolhe exercício e treino; repetido avisa e não muda nada", async () => {
    const user = userEvent.setup();
    renderWithStore(<Home onStart={vi.fn()} />);
    await select(user, "Infraespinhal");
    await user.click(card().getByRole("button", { name: "Adicionar ao treino" }));
    expect(card().getByLabelText("Exercício")).toHaveDisplayValue("Rotação externa na polia");
    await user.selectOptions(card().getByLabelText("Treino"), "Treino A");
    await user.click(card().getByRole("button", { name: "Adicionar" }));
    expect(card().getByText(/^Adicionado ao Treino A: 3 séries de 10\./)).toBeInTheDocument();

    await user.selectOptions(card().getByLabelText("Treino"), "Treino A");
    await user.click(card().getByRole("button", { name: "Adicionar" }));
    expect(card().getByText("Rotação externa na polia já está no Treino A.")).toBeInTheDocument();
  });

  it("trocar de músculo recomeça o formulário com os exercícios dele", async () => {
    const user = userEvent.setup();
    renderWithStore(<Home onStart={vi.fn()} />);
    await select(user, "Infraespinhal");
    await user.click(card().getByRole("button", { name: "Adicionar ao treino" }));
    await user.click(card().getByRole("button", { name: "Sóleo (panturrilha)" }));
    expect(card().queryByLabelText("Exercício")).toBeNull();
    await user.click(card().getByRole("button", { name: "Adicionar ao treino" }));
    expect(card().getByLabelText("Exercício")).toHaveDisplayValue(/sentad/i);
  });

  it("músculo com nota não tem o botão; sem treinos não há dica nem botão", async () => {
    const user = userEvent.setup();
    const { unmount } = renderWithStore(<Home onStart={vi.fn()} />);
    await select(user, "Esternocleidomastoideo");
    expect(card().queryByRole("button", { name: "Adicionar ao treino" })).toBeNull();
    unmount();

    renderWithStore(<Home onStart={vi.fn()} />, { ...sampleState(), workouts: [] });
    await select(user, "Infraespinhal");
    expect(card().queryByRole("button", { name: /^Adicionar ao/ })).toBeNull();
    expect(card().queryByText(/Experimente/)).toBeNull();
  });
});
