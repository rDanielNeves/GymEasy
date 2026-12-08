// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ApiError } from "../src/api.js";
import { Root } from "../src/Root.js";
import { ANA, EMPTY_DATA, fakeApi } from "./fake-api.js";

beforeEach(() => {
  // Pula os primeiros passos: o foco aqui é o acesso à conta.
  window.localStorage.setItem("gymeasy.onboarding.done", "true");
});
afterEach(() => {
  window.localStorage.clear();
});

describe("acesso à conta", () => {
  it("sem sessão, mostra a tela de entrar", async () => {
    render(<Root api={fakeApi()} />);
    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
  });

  it("com sessão, abre direto o app com os dados da conta", async () => {
    const api = fakeApi({
      me: () => Promise.resolve(ANA),
      loadData: () =>
        Promise.resolve({
          ...EMPTY_DATA,
          workouts: [{ id: "w-1", name: "Treino da Ana", muscleGroup: "Peito", exercises: [] }],
        }),
    });
    render(<Root api={api} />);

    expect(await screen.findByText("Olá, Ana!")).toBeInTheDocument();
    expect(screen.getByText("Treino da Ana")).toBeInTheDocument();
  });

  it("cria a conta e entra no app", async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    render(<Root api={api} />);

    await user.click(await screen.findByRole("button", { name: "Criar conta" }));
    await user.type(screen.getByLabelText("Nome"), "Ana");
    await user.type(screen.getByLabelText("E-mail"), "ana@exemplo.com");
    await user.type(screen.getByLabelText("Senha"), "senha-forte-123");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(api.register).toHaveBeenCalledWith("Ana", "ana@exemplo.com", "senha-forte-123");
    expect(await screen.findByRole("heading", { name: "Início" })).toBeInTheDocument();
  });

  it("mostra o erro do servidor no login", async () => {
    const user = userEvent.setup();
    const api = fakeApi({
      login: () => Promise.reject(new ApiError("e-mail ou senha incorretos", 401)),
    });
    render(<Root api={api} />);

    await user.type(await screen.findByLabelText("E-mail"), "ana@exemplo.com");
    await user.type(screen.getByLabelText("Senha"), "errada");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("E-mail ou senha incorretos.");
  });

  it("sair volta para a tela de entrar", async () => {
    const user = userEvent.setup();
    const api = fakeApi({ me: () => Promise.resolve(ANA) });
    render(<Root api={api} />);

    await user.click(await screen.findByRole("button", { name: "Sair" }));
    expect(api.logout).toHaveBeenCalled();
    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
  });

  it("se salvar falhar, avisa e volta ao que está salvo", async () => {
    const user = userEvent.setup();
    const api = fakeApi({
      me: () => Promise.resolve(ANA),
      addMeasurement: () => Promise.reject(new ApiError("erro interno", 500)),
    });
    render(<Root api={api} />);

    await user.click(await screen.findByRole("button", { name: "Medidas" }));
    await user.type(screen.getByLabelText("Valor (kg)"), "80");
    await user.click(screen.getByRole("button", { name: /salvar/i }));

    expect(await screen.findByText(/Não conseguimos salvar/)).toBeInTheDocument();
    await waitFor(() => {
      expect(api.loadData).toHaveBeenCalledTimes(2);
    });
  });

  it("sem servidor, oferece tentar de novo", async () => {
    const api = fakeApi({ me: () => Promise.reject(new ApiError("Sem conexão.", 0)) });
    render(<Root api={api} />);
    expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
  });
});
