// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Measurements } from "../src/screens/Measurements.js";
import { renderWithStore } from "./test-utils.js";

describe("Tela de medidas", () => {
  it("mostra a evolução do peso corporal com resumo acessível", () => {
    renderWithStore(<Measurements />);

    expect(
      screen.getByRole("img", { name: "Peso corporal (kg): de 82,4 kg para 81,5 kg" }),
    ).toBeInTheDocument();
  });

  it("registra uma medida válida e a mostra na lista", async () => {
    const user = userEvent.setup();
    renderWithStore(<Measurements />);

    await user.type(screen.getByLabelText("Valor (kg)"), "80.5");
    await user.click(screen.getByRole("button", { name: "Salvar medida" }));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("80,5 kg")).toBeInTheDocument();
  });

  it("rejeita valor fora da faixa com a mensagem de src/domain", async () => {
    const user = userEvent.setup();
    renderWithStore(<Measurements />);

    await user.type(screen.getByLabelText("Valor (kg)"), "5");
    await user.click(screen.getByRole("button", { name: "Salvar medida" }));

    expect(screen.getByRole("alert")).toHaveTextContent("deve estar entre 20 e 400 kg");
  });

  it("não aceita data posterior a hoje", async () => {
    const user = userEvent.setup();
    renderWithStore(<Measurements />);

    fireEvent.change(screen.getByLabelText("Data da medida"), { target: { value: "2026-02-01" } });
    await user.type(screen.getByLabelText("Valor (kg)"), "80");
    await user.click(screen.getByRole("button", { name: "Salvar medida" }));

    expect(screen.getByRole("alert")).toHaveTextContent("A data não pode ser posterior a hoje.");
  });

  it("mostra a ajuda de faixa e o bloco Como usar", () => {
    renderWithStore(<Measurements />);

    expect(screen.getByText("Como usar")).toBeInTheDocument();
    expect(screen.getByText(/Entre 20 e 400 kg/)).toBeInTheDocument();
  });
});
