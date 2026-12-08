// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RestTimer } from "../src/screens/RestTimer.js";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("Timer de descanso", () => {
  it("conta regressivamente, pausa e continua", () => {
    render(<RestTimer />);

    fireEvent.click(screen.getByRole("button", { name: "Iniciar" }));
    advance(3000);
    expect(screen.getByText("01:27")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    advance(5000);
    expect(screen.getByText("01:27")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    advance(1000);
    expect(screen.getByText("01:26")).toBeInTheDocument();
  });

  it("reinicia para a duração configurada", () => {
    render(<RestTimer />);

    fireEvent.click(screen.getByRole("button", { name: "Iniciar" }));
    advance(2000);
    fireEvent.click(screen.getByRole("button", { name: "Reiniciar" }));

    expect(screen.getByText("01:30")).toBeInTheDocument();
  });

  it("ao terminar mostra o aviso e toca o som quando ativado", () => {
    const playSound = vi.fn();
    render(<RestTimer playSound={playSound} />);

    fireEvent.click(screen.getByLabelText("Aviso sonoro ao fim do descanso"));
    fireEvent.click(screen.getByRole("button", { name: "Iniciar" }));
    advance(90_000);

    expect(screen.getByText("00:00")).toBeInTheDocument();
    expect(screen.getByText("Descanso concluído.")).toBeInTheDocument();
    expect(playSound).toHaveBeenCalledOnce();
  });

  it("não toca o som quando o aviso sonoro está desligado", () => {
    const playSound = vi.fn();
    render(<RestTimer playSound={playSound} />);

    fireEvent.click(screen.getByRole("button", { name: "Iniciar" }));
    advance(90_000);

    expect(screen.getByText("Descanso concluído.")).toBeInTheDocument();
    expect(playSound).not.toHaveBeenCalled();
  });

  it("rejeita duração fora de 1 a 600 segundos", () => {
    render(<RestTimer />);

    fireEvent.change(screen.getByLabelText("Duração do descanso (segundos)"), {
      target: { value: "0" },
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Use um valor inteiro de 1 a 600 segundos.",
    );
  });

  it("aplica a nova duração quando o timer está parado", () => {
    render(<RestTimer />);

    fireEvent.change(screen.getByLabelText("Duração do descanso (segundos)"), {
      target: { value: "60" },
    });

    expect(screen.getByText("01:00")).toBeInTheDocument();
  });
});
