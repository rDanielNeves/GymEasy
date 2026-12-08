// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { History } from "../src/screens/History.js";
import { renderWithStore, sampleState } from "./test-utils.js";
import type { AppState } from "../src/state/types.js";

const DAY_MS = 86_400_000;

/** Estado de exemplo com uma sessão antiga (40 dias), fora do filtro de 30 dias. */
function stateWithOldRun(): AppState {
  const base = sampleState();
  const [firstRun] = base.runs;
  if (!firstRun) throw new Error("estado de exemplo sem sessões");
  const oldRun = {
    ...firstRun,
    id: "run-old",
    startedAt: new Date(Date.UTC(2026, 0, 10) - 40 * DAY_MS).toISOString(),
  };
  return { ...base, runs: [...base.runs, oldRun] };
}

function resultButtons() {
  return screen.queryAllByRole("button", { name: /Ver detalhes/ });
}

describe("Histórico: busca e período", () => {
  it("busca por exercício mostra só as sessões que contêm o exercício", async () => {
    const user = userEvent.setup();
    renderWithStore(<History />);

    await user.type(screen.getByLabelText("Buscar por exercício"), "supino");

    expect(resultButtons()).toHaveLength(2);
  });

  it("mostra mensagem quando nenhuma sessão corresponde à busca", async () => {
    const user = userEvent.setup();
    renderWithStore(<History />);

    await user.type(screen.getByLabelText("Buscar por exercício"), "agachamento");

    expect(screen.getByText("Nenhuma sessão encontrada para este filtro.")).toBeInTheDocument();
  });

  it("o período de 7 dias deixa de fora sessões mais antigas", async () => {
    const user = userEvent.setup();
    renderWithStore(<History />, stateWithOldRun());

    await user.selectOptions(screen.getByLabelText("Período"), "7");

    expect(resultButtons()).toHaveLength(2);
  });

  it("o período de todo o histórico mostra todas as sessões", () => {
    renderWithStore(<History />, stateWithOldRun());

    expect(resultButtons()).toHaveLength(3);
  });

  it("abre o detalhe da sessão com as séries registradas", async () => {
    const user = userEvent.setup();
    renderWithStore(<History />);

    await user.click(resultButtons()[0] as HTMLElement);

    const table = screen.getByRole("table", { name: "Séries de Supino reto" });
    expect(within(table).getAllByRole("row")).toHaveLength(4);
  });
});
