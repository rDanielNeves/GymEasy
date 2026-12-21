// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WorkoutSession } from "../src/screens/WorkoutSession.js";
import { StoreProvider, type Action } from "../src/state/store.js";
import type { AppState } from "../src/state/types.js";
import { FIXED_NOW, sampleState } from "./test-utils.js";

beforeEach(() => {
  window.localStorage.clear();
});

function open(state: AppState = sampleState()) {
  const onAction = vi.fn<(action: Action) => void>();
  render(
    <StoreProvider initialState={state} now={() => new Date(FIXED_NOW)} onAction={onAction}>
      <WorkoutSession workoutId="treino-a" onExit={vi.fn()} />
    </StoreProvider>,
  );
  return onAction;
}
const supino = () => within(screen.getByRole("group", { name: "Supino reto" }));
const crucifixo = () => within(screen.getByRole("group", { name: "Crucifixo" }));

describe("Sessão: última vez e recorde", () => {
  it("mostra o que foi feito da última vez e o recorde", () => {
    open();
    expect(supino().getByText(/^Última vez \(\d\d\/\d\d\): 3×10 com 40 kg$/)).toBeInTheDocument();
    expect(supino().getByText("Seu recorde: 40 kg")).toBeInTheDocument();
  });

  it("comemora ao marcar uma série acima do recorde", async () => {
    const user = userEvent.setup();
    open();
    const load = screen.getByLabelText("Carga da série 1 de Supino reto (kg)");
    await user.clear(load);
    await user.type(load, "45");
    expect(supino().queryByText(/Novo recorde/)).toBeNull();
    await user.click(screen.getByLabelText("Concluída: série 1 de Supino reto"));
    expect(supino().getByText("Novo recorde: 45 kg! Antes era 40 kg.")).toBeInTheDocument();
  });

  it("sem histórico não mostra nada", () => {
    open({ ...sampleState(), runs: [] });
    expect(screen.queryByText(/Última vez/)).toBeNull();
    expect(screen.queryByText(/Seu recorde/)).toBeNull();
  });
});

describe("Sessão: aquecimento e anilhas", () => {
  it("no supino calcula os dois e lembra o peso da barra", async () => {
    const user = userEvent.setup();
    open();
    await user.click(supino().getByText("Aquecimento e anilhas"));
    expect(supino().getByText("10×20 kg, 6×27,5 kg, 3×32,5 kg")).toBeInTheDocument();
    expect(supino().getByText("De cada lado: 10 kg")).toBeInTheDocument();
    await user.selectOptions(supino().getByLabelText("Peso da barra"), "10");
    expect(supino().getByText("De cada lado: 15 kg")).toBeInTheDocument();
    expect(window.localStorage.getItem("gymeasy.bar")).toBe("10");
  });

  it("com halteres mostra só o aquecimento", () => {
    open();
    expect(crucifixo().getByText("Aquecimento")).toBeInTheDocument();
    expect(crucifixo().queryByLabelText("Peso da barra")).toBeNull();
  });
});

describe("Sessão: anotação do exercício", () => {
  it("escreve, mostra e apaga", async () => {
    const user = userEvent.setup();
    const onAction = open();
    await user.click(supino().getByRole("button", { name: "Anotar" }));
    await user.type(supino().getByLabelText("Anotação de Supino reto"), " banco no furo 3 ");
    await user.click(supino().getByRole("button", { name: "Salvar anotação" }));
    expect(supino().getByText("banco no furo 3")).toBeInTheDocument();
    expect(onAction).toHaveBeenLastCalledWith({
      type: "saveNote",
      exerciseId: "supino",
      text: "banco no furo 3",
    });

    await user.click(supino().getByRole("button", { name: "Mudar anotação" }));
    await user.clear(supino().getByLabelText("Anotação de Supino reto"));
    await user.click(supino().getByRole("button", { name: "Salvar anotação" }));
    expect(supino().getByRole("button", { name: "Anotar" })).toBeInTheDocument();
    expect(onAction).toHaveBeenLastCalledWith({ type: "saveNote", exerciseId: "supino", text: "" });
  });

  it("dados guardados por uma versão antiga do app não têm anotações e não quebram", () => {
    const old = { ...sampleState() } as Partial<AppState>;
    delete (old as { notes?: unknown }).notes;
    open(old as AppState);
    expect(supino().getByRole("button", { name: "Anotar" })).toBeInTheDocument();
  });
});
