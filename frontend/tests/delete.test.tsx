// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { History } from "../src/screens/History.js";
import { Measurements } from "../src/screens/Measurements.js";
import { WorkoutList } from "../src/screens/WorkoutList.js";
import { appReducer, StoreProvider, type Action } from "../src/state/store.js";
import { persistAction } from "../src/state/sync.js";
import type { AppState } from "../src/state/types.js";
import { fakeApi } from "./fake-api.js";
import { FIXED_NOW, sampleState } from "./test-utils.js";

/** Renderiza com o estado de exemplo e devolve as ações despachadas. */
function renderTracking(ui: React.ReactElement, state: AppState = sampleState()) {
  const actions: Action[] = [];
  render(
    <StoreProvider
      initialState={state}
      now={() => new Date(FIXED_NOW)}
      onAction={(action) => actions.push(action)}
    >
      {ui}
    </StoreProvider>,
  );
  return actions;
}

const noop = () => undefined;

describe("Excluir treino", () => {
  it("pede confirmação e só apaga depois do Sim", async () => {
    const user = userEvent.setup();
    const actions = renderTracking(<WorkoutList onStart={noop} onEdit={noop} onNew={noop} />);

    await user.click(screen.getByRole("button", { name: "Excluir Treino A" }));
    const confirm = screen.getByRole("group", { name: "Confirmar exclusão de Treino A" });
    expect(confirm).toHaveTextContent("As sessões já feitas continuam no histórico.");
    expect(within(confirm).getByRole("button", { name: "Sim, excluir" })).toHaveFocus();

    await user.click(within(confirm).getByRole("button", { name: "Sim, excluir" }));

    expect(actions).toEqual([{ type: "deleteWorkout", workoutId: "treino-a" }]);
    expect(screen.queryByText("Treino A")).not.toBeInTheDocument();
    expect(screen.getByText("Treino B")).toBeInTheDocument();
  });

  it("Cancelar não apaga e devolve o foco ao botão Excluir", async () => {
    const user = userEvent.setup();
    const actions = renderTracking(<WorkoutList onStart={noop} onEdit={noop} onNew={noop} />);

    await user.click(screen.getByRole("button", { name: "Excluir Treino A" }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(actions).toEqual([]);
    expect(screen.getByRole("button", { name: "Excluir Treino A" })).toHaveFocus();
  });

  it("no estado, leva junto as decisões de carga do treino e mantém as sessões", () => {
    const state = {
      ...sampleState(),
      decidedAt: { "treino-a:supino": "2026-01-01T00:00:00.000Z", "treino-b:remada": "x" },
    };
    const next = appReducer(state, { type: "deleteWorkout", workoutId: "treino-a" });

    expect(next.workouts.map((workout) => workout.id)).toEqual(["treino-b"]);
    expect(next.decidedAt).toEqual({ "treino-b:remada": "x" });
    expect(next.runs).toEqual(state.runs);
  });
});

describe("Excluir sessão", () => {
  it("apaga uma sessão pela lista do histórico", async () => {
    const user = userEvent.setup();
    const state = sampleState();
    const [first] = state.runs;
    if (!first) throw new Error("estado de exemplo sem sessões");
    const actions = renderTracking(<History />, state);
    const before = screen.getAllByRole("button", { name: /Ver detalhes/ }).length;

    const [deleteButton] = screen.getAllByRole("button", { name: /^Excluir a sessão/ });
    if (!deleteButton) throw new Error("sem botão de excluir");
    await user.click(deleteButton);
    await user.click(screen.getByRole("button", { name: "Sim, excluir" }));

    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ type: "deleteRun" });
    expect(screen.getAllByRole("button", { name: /Ver detalhes/ })).toHaveLength(before - 1);
  });

  it("apaga pela tela de detalhes e volta para a lista", async () => {
    const user = userEvent.setup();
    const actions = renderTracking(<History />);

    const [details] = screen.getAllByRole("button", { name: /Ver detalhes/ });
    if (!details) throw new Error("sem sessões");
    await user.click(details);
    await user.click(screen.getByRole("button", { name: /^Excluir a sessão/ }));
    await user.click(screen.getByRole("button", { name: "Sim, excluir" }));

    expect(actions[0]).toMatchObject({ type: "deleteRun" });
    expect(screen.getByRole("heading", { name: "Histórico" })).toBeInTheDocument();
  });
});

describe("Excluir medida", () => {
  it("apaga a medida escolhida", async () => {
    const user = userEvent.setup();
    const actions = renderTracking(<Measurements />);
    const before = screen.getAllByRole("button", { name: /^Excluir a medida/ }).length;

    await user.click(
      screen.getAllByRole("button", { name: /^Excluir a medida de cintura/ })[0] as HTMLElement,
    );
    await user.click(screen.getByRole("button", { name: "Sim, excluir" }));

    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ type: "deleteMeasurement" });
    expect(screen.getAllByRole("button", { name: /^Excluir a medida/ })).toHaveLength(before - 1);
  });
});

describe("sincronização das exclusões", () => {
  it("cada exclusão vai para a rota própria", async () => {
    const api = fakeApi();
    await persistAction(api, { type: "deleteWorkout", workoutId: "w-1" });
    await persistAction(api, { type: "deleteRun", runId: "r-1" });
    await persistAction(api, { type: "deleteMeasurement", measurementId: "m-1" });

    expect(api.deleteWorkout).toHaveBeenCalledWith("w-1");
    expect(api.deleteRun).toHaveBeenCalledWith("r-1");
    expect(api.deleteMeasurement).toHaveBeenCalledWith("m-1");
  });

  it("o cliente da API usa DELETE nas rotas certas", async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
    const { createApi } = await import("../src/api.js");
    const api = createApi(fetchFn);

    await api.deleteWorkout("w-1");
    await api.deleteRun("r-1");
    await api.deleteMeasurement("m-1");

    expect(
      fetchFn.mock.calls.map(([url, init]) => `${init?.method ?? ""} ${url as string}`),
    ).toEqual(["DELETE /api/workouts/w-1", "DELETE /api/runs/r-1", "DELETE /api/measurements/m-1"]);
  });
});
