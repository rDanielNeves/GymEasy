// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WorkoutEditor } from "../src/screens/WorkoutEditor.js";
import { renderWithStore, sampleState } from "./test-utils.js";

function renderEditor(onDone = vi.fn()) {
  const workout = sampleState().workouts.find((item) => item.id === "treino-a");
  renderWithStore(<WorkoutEditor workout={workout} onDone={onDone} />);
  return { onDone };
}

describe("Editor de treino: validação de limites", () => {
  it("exige nome do treino", async () => {
    const user = userEvent.setup();
    const { onDone } = renderEditor();

    await user.clear(screen.getByLabelText("Nome do treino"));
    await user.click(screen.getByRole("button", { name: "Salvar treino" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Informe o nome do treino.");
    expect(onDone).not.toHaveBeenCalled();
  });

  it("rejeita meta de repetições zero", async () => {
    const user = userEvent.setup();
    const { onDone } = renderEditor();

    const reps = screen.getByLabelText("Meta de repetições do exercício 1");
    await user.clear(reps);
    await user.type(reps, "0");
    await user.click(screen.getByRole("button", { name: "Salvar treino" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Supino reto: repetições devem ser inteiras entre 1 e 100",
    );
    expect(onDone).not.toHaveBeenCalled();
  });

  it("rejeita mais de 20 séries planejadas", async () => {
    const user = userEvent.setup();
    renderEditor();

    const sets = screen.getByLabelText("Séries planejadas do exercício 1");
    await user.clear(sets);
    await user.type(sets, "21");
    await user.click(screen.getByRole("button", { name: "Salvar treino" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Supino reto: séries devem ser inteiras entre 1 e 20",
    );
  });

  it("rejeita carga inicial acima de 500 kg", async () => {
    const user = userEvent.setup();
    renderEditor();

    const load = screen.getByLabelText("Carga inicial do exercício 1 (kg)");
    await user.clear(load);
    await user.type(load, "501");
    await user.click(screen.getByRole("button", { name: "Salvar treino" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Supino reto: carga deve estar entre 0 e 500 kg",
    );
  });

  it("salva um treino válido e volta à lista", async () => {
    const user = userEvent.setup();
    const { onDone } = renderEditor();

    await user.click(screen.getByRole("button", { name: "Salvar treino" }));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("move exercícios para cima e para baixo", async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole("button", { name: "Descer Supino reto" }));

    expect(screen.getByLabelText("Exercício 1")).toHaveValue("crucifixo");
    expect(screen.getByLabelText("Exercício 2")).toHaveValue("supino");
  });
});
