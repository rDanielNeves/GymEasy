// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App.js";
import { PlanBuilder } from "../src/screens/PlanBuilder.js";
import { StoreProvider, useStore, type Action } from "../src/state/store.js";
import type { AppState } from "../src/state/types.js";
import { loadWeeklyGoal } from "../src/state/weekly.js";
import { FIXED_NOW, renderWithStore, sampleState } from "./test-utils.js";

beforeEach(() => {
  window.localStorage.setItem("gymeasy.onboarding.done", "true");
});
afterEach(() => {
  window.localStorage.clear();
});

function WorkoutCount() {
  const { state } = useStore();
  return <p data-testid="count">{state.workouts.length}</p>;
}

function renderBuilder(state: AppState = sampleState()) {
  const onAction = vi.fn<(action: Action) => void>();
  const onDone = vi.fn();
  render(
    <StoreProvider initialState={state} now={() => new Date(FIXED_NOW)} onAction={onAction}>
      <PlanBuilder userId={null} onDone={onDone} />
      <WorkoutCount />
    </StoreProvider>,
  );
  return { onAction, onDone };
}

describe("Montar plano pronto", () => {
  it("mostra a prévia da divisão escolhida", async () => {
    const user = userEvent.setup();
    renderBuilder();

    await user.click(screen.getByRole("radio", { name: /4 dias/ }));

    expect(screen.getByText(/^Treino A — /)).toBeInTheDocument();
    expect(screen.getByText(/^Treino D — /)).toBeInTheDocument();
    expect(screen.queryByText(/^Treino E — /)).toBeNull();
  });

  it("criar salva cada treino, guarda a meta e mantém os treinos que já existiam", async () => {
    const user = userEvent.setup();
    const before = sampleState().workouts.length;
    const { onAction, onDone } = renderBuilder();

    await user.click(screen.getByRole("button", { name: "Criar plano" }));

    const saved = onAction.mock.calls.filter(([action]) => action.type === "saveWorkout");
    expect(saved).toHaveLength(3);
    expect(onDone).toHaveBeenCalled();
    expect(loadWeeklyGoal(null, 0)).toBe(3);
    expect(screen.getByTestId("count")).toHaveTextContent(String(before + 3));
  });

  it("cancelar não cria nada", async () => {
    const user = userEvent.setup();
    const { onAction, onDone } = renderBuilder();

    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(onAction).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalled();
  });

  it("a lista de treinos abre a montagem do plano", async () => {
    const user = userEvent.setup();
    renderWithStore(<App />);

    await user.click(screen.getByRole("button", { name: "Treinos" }));
    await user.click(screen.getByRole("button", { name: "Montar plano pronto" }));

    expect(screen.getByRole("heading", { name: "Montar plano pronto" })).toBeInTheDocument();
  });

  it("sem treinos, a Início convida a montar o plano", async () => {
    const user = userEvent.setup();
    renderWithStore(<App />, { ...sampleState(), workouts: [] });

    await user.click(screen.getByRole("button", { name: "Monte seu plano" }));

    expect(screen.getByRole("heading", { name: "Montar plano pronto" })).toBeInTheDocument();
  });
});
