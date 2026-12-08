// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Home } from "../src/screens/Home.js";
import { renderWithStore } from "./test-utils.js";

describe("Início: resumo da semana", () => {
  it("conta as sessões dos últimos 7 dias", () => {
    renderWithStore(<Home onStart={vi.fn()} />);

    expect(screen.getByLabelText("2 sessões nos últimos 7 dias")).toBeInTheDocument();
  });

  it("soma o volume por grupo muscular", () => {
    renderWithStore(<Home onStart={vi.fn()} />);

    // Peito: 2 sessões × (3×10×40 + 2×12×10 + 1×11×10) = 2 × 1550 = 3.100 kg·rep.
    expect(screen.getByText("3.100 kg·rep")).toBeInTheDocument();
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
