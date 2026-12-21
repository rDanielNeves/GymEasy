// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App.js";
import { WorkoutSession } from "../src/screens/WorkoutSession.js";
import {
  clearSessionDrafts,
  latestSessionDraft,
  loadSessionDraft,
} from "../src/state/session-draft.js";
import type { AppState } from "../src/state/types.js";
import { renderWithStore, sampleState } from "./test-utils.js";

const KEY = "gymeasy.session.u1";

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("gymeasy.onboarding.done", "true");
});

const open = (state?: AppState, onExit = vi.fn()) =>
  renderWithStore(<WorkoutSession workoutId="treino-a" userId="u1" onExit={onExit} />, state);
const done = (set: number) =>
  screen.getByLabelText(`Concluída: série ${String(set)} de Supino reto`);
const load = (set: number) =>
  screen.getByLabelText(`Carga da série ${String(set)} de Supino reto (kg)`);

describe("Treino em andamento guardado no aparelho", () => {
  it("volta com as séries, cargas e trocas de antes de o app fechar", async () => {
    const user = userEvent.setup();
    open();
    await user.clear(load(1));
    await user.type(load(1), "41");
    await user.click(done(1));
    cleanup(); // o celular fechou o app

    open();
    expect(done(1)).toBeChecked();
    expect(load(1)).toHaveValue(41);
    expect(done(2)).not.toBeChecked();
    expect(screen.getByText(/Você continuou o treino começado em 10\/01/)).toBeInTheDocument();
  });

  it("só abrir o treino não guarda nada", () => {
    open();
    expect(window.localStorage.getItem(KEY)).toBeNull();
    expect(screen.queryByText(/Você continuou/)).toBeNull();
  });

  it("começar do zero limpa as séries marcadas", async () => {
    const user = userEvent.setup();
    open();
    await user.click(done(1));
    cleanup();
    open();
    await user.click(screen.getByRole("button", { name: "Excluir o treino em andamento" }));
    await user.click(screen.getByRole("button", { name: "Sim, excluir" }));
    expect(done(1)).not.toBeChecked();
    expect(loadSessionDraft("u1", "treino-a")).toBeNull();
    expect(screen.queryByText(/Você continuou/)).toBeNull();
  });

  it("finalizar apaga o rascunho", async () => {
    const user = userEvent.setup();
    const onExit = vi.fn();
    open(undefined, onExit);
    await user.click(done(1));
    await user.click(screen.getByRole("button", { name: "Finalizar sessão" }));
    expect(onExit).toHaveBeenCalledOnce();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it("cada treino e cada conta têm o seu rascunho", async () => {
    const user = userEvent.setup();
    open();
    await user.click(done(1));
    expect(loadSessionDraft("u1", "treino-b")).toBeNull();
    expect(loadSessionDraft("u2", "treino-a")).toBeNull();
    clearSessionDrafts("u1");
    expect(latestSessionDraft("u1")).toBeNull();
  });

  it("rascunho estragado é ignorado", () => {
    for (const raw of [
      "{",
      "[]",
      "5",
      '{"treino-a":null}',
      '{"treino-a":{"items":[{}],"rows":3}}',
    ]) {
      window.localStorage.setItem(KEY, raw);
      open();
      expect(done(1)).not.toBeChecked();
      cleanup();
    }
  });
});

describe("Aviso de treino em andamento", () => {
  async function leaveOpen(user: ReturnType<typeof userEvent.setup>) {
    renderWithStore(<App userId="u1" />);
    await user.click(screen.getByRole("button", { name: "Treinos" }));
    await user.click(screen.getByRole("button", { name: "Iniciar sessão: Treino A" }));
    await user.click(done(1));
    cleanup();
    renderWithStore(<App userId="u1" />);
  }

  it("ao reabrir o app, continua de onde parou", async () => {
    const user = userEvent.setup();
    await leaveOpen(user);
    const banner = screen.getByRole("region", { name: "Treino em andamento" });
    expect(banner).toHaveTextContent("Treino A");
    expect(banner).toHaveTextContent("1 série feita");
    await user.click(within(banner).getByRole("button", { name: "Continuar treino" }));
    expect(done(1)).toBeChecked();
    expect(screen.queryByRole("region", { name: "Treino em andamento" })).toBeNull();
  });

  it("excluir pede confirmação e some com o aviso", async () => {
    const user = userEvent.setup();
    await leaveOpen(user);
    await user.click(screen.getByRole("button", { name: "Excluir o treino em andamento" }));
    expect(latestSessionDraft("u1")).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Sim, excluir" }));
    expect(screen.queryByRole("region", { name: "Treino em andamento" })).toBeNull();
    expect(latestSessionDraft("u1")).toBeNull();
  });

  it("não aparece para um treino que não existe mais", async () => {
    const user = userEvent.setup();
    await leaveOpen(user);
    cleanup();
    const state = sampleState();
    renderWithStore(<App userId="u1" />, {
      ...state,
      workouts: state.workouts.filter((item) => item.id !== "treino-a"),
    });
    expect(screen.queryByRole("region", { name: "Treino em andamento" })).toBeNull();
  });
});

describe("Descanso e tela durante o treino", () => {
  it("marcar uma série começa o descanso; desmarcar não", async () => {
    const user = userEvent.setup();
    open();
    expect(screen.getByRole("button", { name: "Iniciar" })).toBeInTheDocument();
    await user.click(done(1));
    expect(screen.getByRole("button", { name: "Pausar" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pausar" }));
    await user.click(done(1));
    expect(screen.queryByRole("button", { name: "Pausar" })).toBeNull();
  });

  it("a última série do treino não começa descanso", async () => {
    const user = userEvent.setup();
    const state = sampleState();
    open({
      ...state,
      workouts: state.workouts.map((item) => ({
        ...item,
        exercises: item.exercises.slice(0, 1).map((exercise) => ({ ...exercise, plannedSets: 1 })),
      })),
    });
    await user.click(done(1));
    expect(screen.getByRole("button", { name: "Iniciar" })).toBeInTheDocument();
  });

  it("mantém a tela acesa, pede de novo ao voltar para o app e solta ao sair", async () => {
    const release = vi.fn(() => Promise.resolve());
    const request = vi.fn(() => Promise.resolve({ release }));
    Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true });
    try {
      const view = open();
      await vi.waitFor(() => {
        expect(request).toHaveBeenCalledTimes(1);
      });
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.waitFor(() => {
        expect(request).toHaveBeenCalledTimes(2);
      });
      view.unmount();
      await vi.waitFor(() => {
        expect(release).toHaveBeenCalled();
      });
    } finally {
      Reflect.deleteProperty(navigator, "wakeLock");
    }
  });
});
