// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, type Api } from "../src/api.js";
import { Root } from "../src/Root.js";
import { loadOutbox, saveOutbox } from "../src/state/outbox.js";
import { ANA, EMPTY_DATA, fakeApi } from "./fake-api.js";

beforeEach(() => {
  // Pula os primeiros passos: o foco aqui é o acesso à conta.
  window.localStorage.setItem("gymeasy.onboarding.done", "true");
});
afterEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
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

  it("sem convite, não oferece criar conta", async () => {
    render(<Root api={fakeApi()} />);
    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Criar conta" })).not.toBeInTheDocument();
    expect(screen.getByText(/Peça um link a quem administra o app/)).toBeInTheDocument();
  });

  it("com link de convite, cria a conta, entra no app e limpa o código do endereço", async () => {
    window.history.replaceState(null, "", "/#convite=abc123");
    const user = userEvent.setup();
    const api = fakeApi();
    render(<Root api={api} />);

    expect(await screen.findByRole("heading", { name: "Crie sua conta" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Nome"), "Ana");
    await user.type(screen.getByLabelText("E-mail"), "ana@exemplo.com");
    await user.type(screen.getByLabelText("Senha"), "senha-forte-123");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(api.register).toHaveBeenCalledWith(
      "Ana",
      "ana@exemplo.com",
      "senha-forte-123",
      "abc123",
    );
    expect(await screen.findByRole("heading", { name: "Início" })).toBeInTheDocument();
    expect(window.location.hash).toBe("");
  });

  it("com link de nova senha, define a senha e entra", async () => {
    window.history.replaceState(null, "", "/#nova-senha=xyz789");
    const user = userEvent.setup();
    const api = fakeApi();
    render(<Root api={api} />);

    expect(await screen.findByRole("heading", { name: "Nova senha" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Nova senha", { selector: "input" }), "nova-senha-456");
    await user.type(screen.getByLabelText("Repita a nova senha"), "outra-456");
    await user.click(screen.getByRole("button", { name: "Salvar nova senha" }));
    expect(screen.getByRole("alert")).toHaveTextContent("estão diferentes");
    expect(api.resetPassword).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText("Repita a nova senha"));
    await user.type(screen.getByLabelText("Repita a nova senha"), "nova-senha-456");
    await user.click(screen.getByRole("button", { name: "Salvar nova senha" }));
    expect(api.resetPassword).toHaveBeenCalledWith("xyz789", "nova-senha-456");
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

  async function addWeight(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole("button", { name: "Medidas" }));
    await user.type(screen.getByLabelText("Valor (kg)"), "80.5");
    await user.click(screen.getByRole("button", { name: /salvar/i }));
  }

  it("sem rede ao salvar, mantém a medida na tela e mostra pendente", async () => {
    const user = userEvent.setup();
    const api = fakeApi({
      me: () => Promise.resolve(ANA),
      addMeasurement: vi.fn<Api["addMeasurement"]>().mockRejectedValue(new ApiError("x", 0)),
    });
    render(<Root api={api} />);
    await addWeight(user);

    expect(await screen.findByText(/1 alteração aguardando envio/)).toHaveAttribute(
      "role",
      "status",
    );
    expect(screen.getByText("80,5 kg")).toBeInTheDocument();
    expect(api.loadData).toHaveBeenCalledTimes(1);
  });

  it("envia quando a conexão volta", async () => {
    const user = userEvent.setup();
    const addMeasurement = vi
      .fn<Api["addMeasurement"]>()
      .mockRejectedValueOnce(new ApiError("x", 0))
      .mockResolvedValue(undefined);
    const api = fakeApi({ me: () => Promise.resolve(ANA), addMeasurement });
    render(<Root api={api} />);
    await addWeight(user);
    await screen.findByText(/aguardando envio/);

    window.dispatchEvent(new Event("online"));

    await waitFor(() => {
      expect(screen.queryByText(/aguardando envio/)).not.toBeInTheDocument();
    });
    expect(addMeasurement).toHaveBeenCalledTimes(2);
  });

  it("recusa do servidor avisa e volta ao que está salvo", async () => {
    const user = userEvent.setup();
    const api = fakeApi({
      me: () => Promise.resolve(ANA),
      addMeasurement: () => Promise.reject(new ApiError("valor fora da faixa", 400)),
    });
    render(<Root api={api} />);
    await addWeight(user);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("valor fora da faixa");
    expect(alert).toHaveTextContent("Ela foi descartada");
    await waitFor(() => {
      expect(api.loadData).toHaveBeenCalledTimes(2);
    });
  });

  /** Deixa na fila uma medida cujo envio só termina quando o teste mandar. */
  function pendingMeasurementSend() {
    saveOutbox(ANA.id, [
      { type: "addMeasurement", entry: { id: "m-0", type: "waist", date: "2026-12-01", value: 1 } },
    ]);
    let fail!: (error: Error) => void;
    const addMeasurement = vi.fn<Api["addMeasurement"]>(
      () =>
        new Promise<void>((_resolve, reject) => {
          fail = reject;
        }),
    );
    return {
      addMeasurement,
      fail: (error: Error) => {
        fail(error);
      },
    };
  }

  async function startTyping(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole("button", { name: "Medidas" }));
    await user.type(screen.getByLabelText("Valor (kg)"), "80.5");
  }

  it("recusa em segundo plano não tira a pessoa do que está fazendo", async () => {
    const user = userEvent.setup();
    const send = pendingMeasurementSend();
    const api = fakeApi({ me: () => Promise.resolve(ANA), addMeasurement: send.addMeasurement });
    render(<Root api={api} />);
    await startTyping(user);

    send.fail(new ApiError("valor fora da faixa", 400));

    expect(await screen.findByRole("alert")).toHaveTextContent("Ela foi descartada");
    await waitFor(() => {
      expect(api.loadData).toHaveBeenCalledTimes(2);
    });
    expect(screen.getByLabelText("Valor (kg)")).toHaveValue(80.5);
  });

  it("sessão expirada em segundo plano avisa sem fechar a tela", async () => {
    const user = userEvent.setup();
    const send = pendingMeasurementSend();
    const api = fakeApi({ me: () => Promise.resolve(ANA), addMeasurement: send.addMeasurement });
    render(<Root api={api} />);
    await startTyping(user);

    send.fail(new ApiError("Faça login", 401));

    expect(await screen.findByRole("alert")).toHaveTextContent("Sua sessão expirou");
    expect(screen.getByLabelText("Valor (kg)")).toHaveValue(80.5);
    expect(loadOutbox(ANA.id)).toHaveLength(1);
  });

  it("abre sem internet com os últimos dados", async () => {
    const online = fakeApi({
      me: () => Promise.resolve(ANA),
      loadData: () =>
        Promise.resolve({
          ...EMPTY_DATA,
          workouts: [{ id: "w-1", name: "Treino da Ana", muscleGroup: "Peito", exercises: [] }],
        }),
    });
    const first = render(<Root api={online} />);
    expect(await screen.findByText("Treino da Ana")).toBeInTheDocument();
    first.unmount();

    render(<Root api={fakeApi({ me: () => Promise.reject(new ApiError("Sem conexão.", 0)) })} />);
    expect(await screen.findByText("Treino da Ana")).toBeInTheDocument();
  });

  it("sem servidor, oferece tentar de novo", async () => {
    const api = fakeApi({ me: () => Promise.reject(new ApiError("Sem conexão.", 0)) });
    render(<Root api={api} />);
    expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
  });
});
