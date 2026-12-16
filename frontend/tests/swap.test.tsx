// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WorkoutEditor } from "../src/screens/WorkoutEditor.js";
import { WorkoutSession } from "../src/screens/WorkoutSession.js";
import { StoreProvider, type Action } from "../src/state/store.js";
import { FIXED_NOW, sampleState } from "./test-utils.js";

// Treino A dos dados de exemplo: supino reto e crucifixo (ambos de peito).

function renderWithSpy(ui: React.ReactElement) {
  const onAction = vi.fn<(action: Action) => void>();
  render(
    <StoreProvider initialState={sampleState()} now={() => new Date(FIXED_NOW)} onAction={onAction}>
      {ui}
    </StoreProvider>,
  );
  return onAction;
}

function treinoA() {
  const workout = sampleState().workouts.find((item) => item.id === "treino-a");
  if (!workout) throw new Error("treino-a ausente nos dados de exemplo");
  return workout;
}

describe("Trocar exercício no editor", () => {
  it("lista alternativas do mesmo músculo, sem as que já estão no treino", async () => {
    const user = userEvent.setup();
    renderWithSpy(<WorkoutEditor workout={treinoA()} onDone={vi.fn()} />);
    const first = screen.getByRole("group", { name: "Exercício 1" });

    await user.click(within(first).getByRole("button", { name: "Trocar" }));

    expect(
      within(first).getByRole("button", { name: "Usar Supino inclinado" }),
    ).toBeInTheDocument();
    expect(within(first).queryByRole("button", { name: "Usar Crucifixo" })).toBeNull();
    expect(within(first).queryByRole("button", { name: "Usar Remada curvada" })).toBeNull();
  });

  it("trocar muda o exercício da linha e zera a carga", async () => {
    const user = userEvent.setup();
    renderWithSpy(<WorkoutEditor workout={treinoA()} onDone={vi.fn()} />);
    const first = () => screen.getByRole("group", { name: "Exercício 1" });

    await user.click(within(first()).getByRole("button", { name: "Trocar" }));
    await user.click(
      within(first()).getByRole("button", { name: "Usar Supino reto com halteres" }),
    );

    expect(screen.getByLabelText("Exercício 1")).toHaveValue("supino-halteres");
    expect(screen.getByLabelText("Carga inicial do exercício 1 (kg)")).toHaveValue(0);
  });

  it("o seletor agrupa os exercícios por músculo", () => {
    renderWithSpy(<WorkoutEditor workout={treinoA()} onDone={vi.fn()} />);
    const select = screen.getByLabelText("Exercício 1");
    expect(within(select).getByRole("group", { name: "Costas" })).toBeInTheDocument();
  });
});

describe("Trocar só hoje na sessão", () => {
  it("troca o exercício só nesta sessão e grava o novo no histórico", async () => {
    const user = userEvent.setup();
    const onAction = renderWithSpy(<WorkoutSession workoutId="treino-a" onExit={vi.fn()} />);
    const supino = screen.getByRole("group", { name: "Supino reto" });

    await user.click(within(supino).getByRole("button", { name: "Trocar só hoje" }));
    expect(within(supino).queryByRole("button", { name: "Usar Crucifixo" })).toBeNull();
    await user.click(within(supino).getByRole("button", { name: "Usar Supino na máquina" }));

    expect(screen.getByRole("group", { name: "Supino na máquina" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Supino reto" })).toBeNull();

    await user.click(screen.getByRole("button", { name: /Finalizar sessão/ }));

    const actions = onAction.mock.calls.map(([action]) => action);
    expect(actions.some((action) => action.type === "saveWorkout")).toBe(false);
    const finish = actions.find((action) => action.type === "finishRun");
    expect(
      finish?.type === "finishRun" ? finish.run.exercises.map((e) => e.exerciseId) : [],
    ).toEqual(["supino-maquina", "crucifixo"]);
  });
});
