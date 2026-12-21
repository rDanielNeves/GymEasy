// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WorkoutEditor } from "../src/screens/WorkoutEditor.js";
import { WorkoutSession } from "../src/screens/WorkoutSession.js";
import { StoreProvider, type Action } from "../src/state/store.js";
import { FIXED_NOW, sampleState } from "./test-utils.js";

// Treino A dos dados de exemplo: supino reto e crucifixo (ambos de peito).

beforeEach(() => {
  window.localStorage.clear();
});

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

function finishedRun(onAction: ReturnType<typeof renderWithSpy>) {
  const finish = onAction.mock.calls
    .map(([action]) => action)
    .find((action) => action.type === "finishRun");
  if (finish?.type !== "finishRun") throw new Error("sessão não foi finalizada");
  return finish.run;
}

describe("Trocar só hoje: o que já foi feito", () => {
  it("trocar depois de uma série feita mantém essa série no histórico", async () => {
    const user = userEvent.setup();
    const onAction = renderWithSpy(<WorkoutSession workoutId="treino-a" onExit={vi.fn()} />);

    await user.click(screen.getByLabelText("Concluída: série 1 de Supino reto"));
    const supino = screen.getByRole("group", { name: "Supino reto" });
    await user.click(within(supino).getByRole("button", { name: "Trocar só hoje" }));
    await user.click(within(supino).getByRole("button", { name: "Usar Supino na máquina" }));

    expect(screen.getByRole("group", { name: "Supino reto" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Supino na máquina" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Finalizar sessão/ }));

    const run = finishedRun(onAction);
    expect(run.exercises.map((item) => item.exerciseId)).toEqual([
      "supino",
      "supino-maquina",
      "crucifixo",
    ]);
    expect(run.exercises[0]?.sets).toHaveLength(1);
  });

  it("voltar ao exercício original mantém a meta do treino", async () => {
    const user = userEvent.setup();
    const onAction = renderWithSpy(<WorkoutSession workoutId="treino-a" onExit={vi.fn()} />);
    const original = treinoA().exercises.find((item) => item.exerciseId === "supino");

    let group = screen.getByRole("group", { name: "Supino reto" });
    await user.click(within(group).getByRole("button", { name: "Trocar só hoje" }));
    await user.click(within(group).getByRole("button", { name: "Usar Supino na máquina" }));
    group = screen.getByRole("group", { name: "Supino na máquina" });
    await user.click(within(group).getByRole("button", { name: "Trocar só hoje" }));
    await user.click(within(group).getByRole("button", { name: "Usar Supino reto" }));
    await user.click(screen.getByRole("button", { name: /Finalizar sessão/ }));

    expect(finishedRun(onAction).exercises[0]).toMatchObject({
      exerciseId: "supino",
      targetLoadKg: original?.targetLoadKg,
    });
  });

  it("o exercício trocado começa sem carga, para a pessoa informar", async () => {
    const user = userEvent.setup();
    renderWithSpy(<WorkoutSession workoutId="treino-a" onExit={vi.fn()} />);
    const supino = screen.getByRole("group", { name: "Supino reto" });

    await user.click(within(supino).getByRole("button", { name: "Trocar só hoje" }));
    await user.click(within(supino).getByRole("button", { name: "Usar Supino na máquina" }));

    expect(screen.getByLabelText("Carga da série 1 de Supino na máquina (kg)")).toHaveValue(null);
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
