// @vitest-environment jsdom
import type { WorkoutRun } from "@gymeasy/shared";
import { fireEvent, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Home } from "../src/screens/Home.js";
import { loadWeeklyGoal, saveWeeklyGoal } from "../src/state/weekly.js";
import { renderWithStore, sampleState } from "./test-utils.js";

describe("Início: resumo da semana", () => {
  it("conta as sessões só no card da meta (segunda a domingo), sem um card de 7 dias", () => {
    renderWithStore(<Home onStart={vi.fn()} />);

    expect(screen.queryByText("Sessões na semana")).not.toBeInTheDocument();
    expect(screen.queryByText("Últimos 7 dias")).not.toBeInTheDocument();
  });

  it("mostra as séries do Peito na semana no boneco", () => {
    renderWithStore(<Home onStart={vi.fn()} />);

    // Só a sessão de quinta cai na semana (segunda a domingo) de FIXED_NOW: 3 + 3 séries.
    expect(screen.getByText(/^Peito · 6 séries · 60%/)).toBeInTheDocument();
  });

  it("sugere o treino feito há mais tempo, ou nunca feito, e inicia a sessão", () => {
    const onStart = vi.fn();
    renderWithStore(<Home onStart={onStart} />);

    expect(screen.getByText("Treino B")).toBeInTheDocument();
    expect(screen.getByText(/ainda não foi feito/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Iniciar treino sugerido: Treino B" }));

    expect(onStart).toHaveBeenCalledExactlyOnceWith("treino-b");
  });
});

describe("Início: meta da semana", () => {
  afterEach(() => {
    localStorage.clear();
  });

  // FIXED_NOW é sábado, 10/01/2026: a semana começou na segunda, 05/01.
  function runsThisWeek(count: number): WorkoutRun[] {
    return Array.from({ length: count }, (_, index) => ({
      id: `r-${String(index)}`,
      workoutId: "treino-a",
      workoutName: "Treino A",
      startedAt: new Date(2026, 0, 6 + index, 10).toISOString(),
      exercises: [],
    }));
  }

  it("mostra quantos treinos faltam para a meta guardada", () => {
    saveWeeklyGoal(null, 3);
    renderWithStore(<Home onStart={vi.fn()} />, { ...sampleState(), runs: runsThisWeek(1) });

    expect(screen.getByText("1 de 3 treinos")).toBeInTheDocument();
    expect(screen.getByText(/Cumpra a meta desta semana/)).toBeInTheDocument();
  });

  it("comemora quando a meta é cumprida e conta a sequência", () => {
    saveWeeklyGoal(null, 3);
    renderWithStore(<Home onStart={vi.fn()} />, { ...sampleState(), runs: runsThisWeek(3) });

    expect(screen.getByText(/Meta cumprida!/)).toBeInTheDocument();
    expect(screen.getByText("Sequência: 1 semana cumprindo a meta")).toBeInTheDocument();
  });

  it("muda a meta", async () => {
    const user = userEvent.setup();
    saveWeeklyGoal(null, 3);
    renderWithStore(<Home onStart={vi.fn()} />, { ...sampleState(), runs: runsThisWeek(1) });

    await user.click(screen.getByRole("button", { name: "Mudar meta" }));
    const field = screen.getByLabelText("Treinos por semana");
    await user.clear(field);
    await user.type(field, "4");
    await user.click(screen.getByRole("button", { name: "Salvar meta" }));

    expect(screen.getByText("1 de 4 treinos")).toBeInTheDocument();
    expect(loadWeeklyGoal(null, 0)).toBe(4);
  });
});
