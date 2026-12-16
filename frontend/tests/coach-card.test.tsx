// @vitest-environment jsdom
import type { WorkoutRun } from "@gymeasy/shared";
import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { CoachCard } from "../src/screens/CoachCard.js";
import { FIXED_NOW, renderWithStore, sampleState } from "./test-utils.js";

afterEach(() => {
  localStorage.clear();
});

/** Cinco sessões de supino com o mesmo desempenho, a cada 3 dias. */
function flatSupino(): WorkoutRun[] {
  return [0, 1, 2, 3, 4].map((index) => ({
    id: `r-${String(index)}`,
    workoutId: "treino-a",
    workoutName: "Treino A",
    startedAt: new Date(FIXED_NOW.getTime() - (index * 3 + 1) * 86_400_000).toISOString(),
    exercises: [
      {
        exerciseId: "supino",
        plannedSets: 1,
        targetReps: 1,
        targetLoadKg: 0,
        sets: [{ setNumber: 1, reps: 30, loadKg: 50 }],
      },
    ],
  }));
}

describe("Cartão Seu coach", () => {
  it("mostra a observação e some com Entendi", async () => {
    const user = userEvent.setup();
    renderWithStore(<CoachCard userId={null} />, { ...sampleState(), runs: flatSupino() });

    expect(screen.getByRole("heading", { name: "Seu coach" })).toBeInTheDocument();
    expect(screen.getByText(/Supino reto sem evoluir há 4 sessões/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Entendi" }));

    expect(screen.queryByText(/Supino reto sem evoluir/)).toBeNull();
  });

  it("sem histórico, pede mais treinos", () => {
    renderWithStore(<CoachCard userId={null} />, { ...sampleState(), runs: [] });

    expect(screen.getByText(/Registre mais treinos/)).toBeInTheDocument();
  });
});
