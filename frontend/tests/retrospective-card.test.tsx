// @vitest-environment jsdom
import type { WorkoutRun } from "@gymeasy/shared";
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { History } from "../src/screens/History.js";
import { Home } from "../src/screens/Home.js";
import { StoreProvider } from "../src/state/store.js";
import { sampleState } from "./test-utils.js";

afterEach(() => {
  window.localStorage.clear();
});

function run(date: Date): WorkoutRun {
  return {
    id: date.toISOString(),
    workoutId: "treino-a",
    workoutName: "Treino A",
    startedAt: date.toISOString(),
    exercises: [
      {
        exerciseId: "supino",
        plannedSets: 3,
        targetReps: 10,
        targetLoadKg: 40,
        sets: [1, 2, 3].map((setNumber) => ({ setNumber, reps: 10, loadKg: 40 })),
      },
    ],
  };
}

const RUNS = [
  run(new Date(2026, 9, 20, 10)),
  run(new Date(2026, 10, 3, 10)),
  run(new Date(2026, 10, 10, 10)),
];

function renderAt(now: Date, ui: ReactElement) {
  return render(
    <StoreProvider initialState={{ ...sampleState(), runs: RUNS }} now={() => new Date(now)}>
      {ui}
    </StoreProvider>,
  );
}

describe("Retrospectiva na Início", () => {
  it("aparece no começo do mês e some ao dispensar, para sempre", async () => {
    const user = userEvent.setup();
    const first = renderAt(new Date(2026, 11, 3, 9), <Home onStart={vi.fn()} userId="u-1" />);
    expect(
      screen.getByRole("heading", { name: "Seu mês de novembro de 2026" }),
    ).toBeInTheDocument();
    expect(screen.getByText("2 de 9 treinos")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Dispensar" }));
    expect(screen.queryByText(/Seu mês de/)).not.toBeInTheDocument();

    first.unmount();
    renderAt(new Date(2026, 11, 4, 9), <Home onStart={vi.fn()} userId="u-1" />);
    expect(screen.queryByText(/Seu mês de/)).not.toBeInTheDocument();
  });

  it("depois do dia 7 não aparece", () => {
    renderAt(new Date(2026, 11, 10, 9), <Home onStart={vi.fn()} userId="u-1" />);
    expect(screen.queryByText(/Seu mês de/)).not.toBeInTheDocument();
  });
});

describe("Retrospectivas no Histórico", () => {
  it("lista os meses anteriores, do mais recente ao mais antigo, sem dispensar", () => {
    renderAt(new Date(2026, 11, 17, 9), <History userId="u-1" />);
    const titles = screen
      .getAllByRole("heading", { name: /^Seu mês de/ })
      .map((item) => item.textContent);
    expect(titles).toEqual(["Seu mês de novembro de 2026", "Seu mês de outubro de 2026"]);
    expect(screen.queryByRole("button", { name: "Dispensar" })).not.toBeInTheDocument();
  });
});
