// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WorkoutSession } from "../src/screens/WorkoutSession.js";
import { renderWithStore } from "./test-utils.js";

// Treino A: supino (sugestão de aumento para 42,5 kg) e crucifixo (manutenção).

beforeEach(() => {
  window.localStorage.clear();
});

function supinoSection() {
  return screen.getByRole("group", { name: "Supino reto" });
}

describe("Sessão de treino: sugestão de carga", () => {
  it("mostra a sugestão de aumento para o supino", () => {
    renderWithStore(<WorkoutSession workoutId="treino-a" onExit={vi.fn()} />);
    expect(within(supinoSection()).getByText("42,5 kg")).toBeInTheDocument();
  });

  it("aceitar aplica a carga sugerida nas séries ainda não concluídas", async () => {
    const user = userEvent.setup();
    renderWithStore(<WorkoutSession workoutId="treino-a" onExit={vi.fn()} />);

    await user.click(within(supinoSection()).getByRole("button", { name: "Aceitar sugestão" }));

    expect(screen.getByLabelText("Carga da série 1 de Supino reto (kg)")).toHaveValue(42.5);
    expect(screen.getByLabelText("Carga da série 3 de Supino reto (kg)")).toHaveValue(42.5);
  });

  it("ajustar aplica a carga escolhida pelo usuário", async () => {
    const user = userEvent.setup();
    renderWithStore(<WorkoutSession workoutId="treino-a" onExit={vi.fn()} />);

    await user.click(within(supinoSection()).getByRole("button", { name: "Ajustar carga" }));
    await user.type(within(supinoSection()).getByLabelText("Nova carga (kg)"), "45");
    await user.click(within(supinoSection()).getByRole("button", { name: "Confirmar ajuste" }));

    expect(screen.getByLabelText("Carga da série 1 de Supino reto (kg)")).toHaveValue(45);
  });

  it("recusar mantém a carga e suspende a sugestão", async () => {
    const user = userEvent.setup();
    renderWithStore(<WorkoutSession workoutId="treino-a" onExit={vi.fn()} />);

    await user.click(within(supinoSection()).getByRole("button", { name: "Recusar sugestão" }));

    expect(screen.getByLabelText("Carga da série 1 de Supino reto (kg)")).toHaveValue(40);
    expect(within(supinoSection()).getByText(/suspensa após recusa/)).toBeInTheDocument();
    expect(within(supinoSection()).queryByRole("button", { name: "Aceitar sugestão" })).toBeNull();
  });
});

describe("Sessão de treino: registro e finalização", () => {
  it("bloqueia a finalização com repetições fora do limite, com a mensagem de src/domain", async () => {
    const user = userEvent.setup();
    const onExit = vi.fn();
    renderWithStore(<WorkoutSession workoutId="treino-a" onExit={onExit} />);

    const reps = screen.getByLabelText("Repetições da série 1 de Supino reto");
    await user.clear(reps);
    await user.type(reps, "0");
    await user.click(screen.getByLabelText("Concluída: série 1 de Supino reto"));
    await user.click(screen.getByRole("button", { name: "Finalizar sessão" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Supino reto, série 1: repetições devem ser inteiras entre 1 e 100",
    );
    expect(onExit).not.toHaveBeenCalled();
  });

  it("finaliza com séries concluídas válidas e volta ao histórico", async () => {
    const user = userEvent.setup();
    const onExit = vi.fn();
    renderWithStore(<WorkoutSession workoutId="treino-a" onExit={onExit} />);

    await user.click(screen.getByLabelText("Concluída: série 1 de Supino reto"));
    await user.click(screen.getByLabelText("Concluída: série 2 de Supino reto"));
    await user.click(screen.getByRole("button", { name: "Finalizar sessão" }));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(onExit).toHaveBeenCalledOnce();
  });
});
