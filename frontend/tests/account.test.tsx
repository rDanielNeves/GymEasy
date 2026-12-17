// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, type Api } from "../src/api.js";
import { Root } from "../src/Root.js";
import { ANA, fakeApi } from "./fake-api.js";

beforeEach(() => {
  window.localStorage.setItem("gymeasy.onboarding.done", "true");
});
afterEach(() => {
  window.localStorage.clear();
});

/** Abre o app logado como Ana e vai para Minha conta. */
async function openAccount(overrides: Parameters<typeof fakeApi>[0] = {}) {
  const user = userEvent.setup();
  const api = fakeApi({ me: () => Promise.resolve(ANA), ...overrides });
  render(<Root api={api} />);
  await user.click(await screen.findByRole("button", { name: "Minha conta" }));
  expect(screen.getByRole("heading", { name: "Minha conta" })).toBeInTheDocument();
  return { user, api };
}

describe("Minha conta", () => {
  it("troca o nome e atualiza o cabeçalho", async () => {
    const { user } = await openAccount({
      updateProfile: (name) => Promise.resolve({ ...ANA, name }),
    });
    expect(screen.getByText(`E-mail: ${ANA.email}`)).toBeInTheDocument();

    const field = screen.getByLabelText("Como quer ser chamado");
    await user.clear(field);
    await user.type(field, "Ana Paula");
    await user.click(screen.getByRole("button", { name: "Salvar nome" }));

    expect(await screen.findByText("Nome atualizado.")).toBeInTheDocument();
    expect(screen.getByText("Olá, Ana Paula!")).toBeInTheDocument();
  });

  it("não envia a troca de senha se a confirmação for diferente", async () => {
    const { user, api } = await openAccount();

    await user.type(screen.getByLabelText("Senha atual"), "senha-forte-123");
    await user.type(screen.getByLabelText("Nova senha"), "nova-senha-123");
    await user.type(screen.getByLabelText("Repita a nova senha"), "outra-coisa-123");
    await user.click(screen.getByRole("button", { name: "Trocar senha" }));

    expect(screen.getByRole("alert")).toHaveTextContent("estão diferentes");
    expect(api.changePassword).not.toHaveBeenCalled();
  });

  it("troca a senha e mostra o erro do servidor quando a atual está errada", async () => {
    const changePassword = vi
      .fn<Api["changePassword"]>()
      .mockRejectedValueOnce(new ApiError("senha atual incorreta", 400))
      .mockResolvedValue(undefined);
    const { user } = await openAccount({ changePassword });

    await user.type(screen.getByLabelText("Senha atual"), "errada-123");
    await user.type(screen.getByLabelText("Nova senha"), "nova-senha-123");
    await user.type(screen.getByLabelText("Repita a nova senha"), "nova-senha-123");
    await user.click(screen.getByRole("button", { name: "Trocar senha" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Senha atual incorreta.");

    await user.clear(screen.getByLabelText("Senha atual"));
    await user.type(screen.getByLabelText("Senha atual"), "senha-forte-123");
    await user.click(screen.getByRole("button", { name: "Trocar senha" }));

    expect(await screen.findByText(/Senha trocada/)).toBeInTheDocument();
    expect(changePassword).toHaveBeenLastCalledWith("senha-forte-123", "nova-senha-123");
    expect(screen.getByLabelText("Senha atual")).toHaveValue("");
  });

  it("excluir a conta exige a caixa marcada e volta para a tela de entrar", async () => {
    const { user, api } = await openAccount();

    await user.type(screen.getByLabelText("Sua senha"), "senha-forte-123");
    await user.click(screen.getByRole("button", { name: "Excluir minha conta" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Marque a caixa");
    expect(api.deleteAccount).not.toHaveBeenCalled();

    await user.click(screen.getByLabelText("Entendo que todos os meus dados serão apagados"));
    await user.click(screen.getByRole("button", { name: "Excluir minha conta" }));

    expect(api.deleteAccount).toHaveBeenCalledWith("senha-forte-123");
    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
  });

  it("o cliente da API usa as rotas da conta", async () => {
    const calls: string[] = [];
    const { createApi } = await import("../src/api.js");
    const api = createApi((url, init) => {
      calls.push(`${init?.method ?? ""} ${url as string} ${init?.body as string}`);
      return Promise.resolve(
        url === "/api/auth/me" ? Response.json(ANA) : new Response(null, { status: 204 }),
      );
    });

    await api.updateProfile("Ana");
    await api.changePassword("a", "b");
    await api.deleteAccount("c");

    expect(calls).toEqual([
      'PATCH /api/auth/me {"name":"Ana"}',
      'PUT /api/auth/password {"currentPassword":"a","newPassword":"b"}',
      'DELETE /api/auth/me {"password":"c"}',
    ]);
  });
});

describe("Família", () => {
  const ADMIN = { ...ANA, isAdmin: true };
  const BIA = { id: "u-2", name: "Bia", email: "bia@exemplo.com", isAdmin: false };

  it("só aparece para quem administra", async () => {
    await openAccount();
    expect(screen.queryByRole("heading", { name: "Família" })).not.toBeInTheDocument();
  });

  it("gera convite e mostra o link para enviar", async () => {
    const { user, api } = await openAccount({ me: () => Promise.resolve(ADMIN) });
    expect(await screen.findByRole("heading", { name: "Família" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Gerar convite" }));
    expect(api.createInvite).toHaveBeenCalled();
    const link = await screen.findByLabelText("Link para enviar");
    expect(link).toHaveValue(`${window.location.origin}/#convite=codigo-123`);
  });

  it("gera link de nova senha para outra pessoa e cancela convite pendente", async () => {
    const { user, api } = await openAccount({
      me: () => Promise.resolve(ADMIN),
      family: vi.fn<Api["family"]>().mockResolvedValue({
        members: [ADMIN, BIA],
        invites: [{ id: "i-1", expiresAt: "2026-12-24T12:00:00.000Z" }],
      }),
    });

    expect(await screen.findByText("Bia")).toBeInTheDocument();
    // Para si mesmo não há botão: quem administra troca a própria senha no formulário acima.
    expect(screen.getAllByRole("button", { name: /Gerar link de nova senha/ })).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Gerar link de nova senha para Bia" }));
    expect(api.createResetLink).toHaveBeenCalledWith("u-2");
    expect(await screen.findByLabelText("Link para enviar")).toHaveValue(
      `${window.location.origin}/#nova-senha=codigo-123`,
    );

    await user.click(screen.getByRole("button", { name: /Cancelar convite/ }));
    expect(api.cancelInvite).toHaveBeenCalledWith("i-1");
  });
});
