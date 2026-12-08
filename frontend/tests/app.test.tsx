// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "../src/App.js";
import { renderWithStore } from "./test-utils.js";

const ONBOARDING_KEY = "gymeasy.onboarding.done";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
});

describe("Aplicação: primeira abertura e navegação", () => {
  it("mostra os primeiros passos na primeira abertura", () => {
    renderWithStore(<App />);

    expect(screen.getByRole("heading", { name: "Bem-vindo ao GymEasy" })).toBeInTheDocument();
  });

  it("ao começar, grava a preferência e abre o início", async () => {
    const user = userEvent.setup();
    renderWithStore(<App />);

    await user.click(screen.getByRole("button", { name: "Começar" }));

    expect(window.localStorage.getItem(ONBOARDING_KEY)).toBe("true");
    expect(screen.getByRole("heading", { name: "Início" })).toBeInTheDocument();
  });

  it("não mostra os primeiros passos quando já foram concluídos", () => {
    window.localStorage.setItem(ONBOARDING_KEY, "true");
    renderWithStore(<App />);

    expect(screen.queryByRole("heading", { name: "Bem-vindo ao GymEasy" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Início" })).toBeInTheDocument();
  });

  it("navega entre Medidas e Histórico pela barra principal", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(ONBOARDING_KEY, "true");
    renderWithStore(<App />);

    await user.click(screen.getByRole("button", { name: "Medidas" }));
    expect(screen.getByRole("heading", { name: "Medidas corporais" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Histórico" }));
    expect(screen.getByRole("heading", { name: "Histórico" })).toBeInTheDocument();
  });
});
