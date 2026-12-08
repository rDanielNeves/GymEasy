// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SuggestionPanel } from "../src/screens/SuggestionPanel.js";

function renderPanel(suggestion: Parameters<typeof SuggestionPanel>[0]["suggestion"]) {
  const onAccept = vi.fn();
  const onAdjust = vi.fn();
  const onRefuse = vi.fn();
  render(
    <SuggestionPanel
      exerciseName="Supino reto"
      suggestion={suggestion}
      onAccept={onAccept}
      onAdjust={onAdjust}
      onRefuse={onRefuse}
    />,
  );
  return { onAccept, onAdjust, onRefuse };
}

const increase = {
  kind: "increase" as const,
  suggestedLoadKg: 42.5,
  reason: "meta cumprida em todas as séries nas duas últimas sessões",
};

describe("SuggestionPanel: sugestão de aumento", () => {
  it("mostra a carga sugerida em kg", () => {
    renderPanel(increase);
    expect(screen.getByText("42,5 kg")).toBeInTheDocument();
  });

  it("aceitar envia exatamente a carga sugerida", async () => {
    const user = userEvent.setup();
    const { onAccept, onAdjust, onRefuse } = renderPanel(increase);

    await user.click(screen.getByRole("button", { name: "Aceitar sugestão" }));

    expect(onAccept).toHaveBeenCalledExactlyOnceWith(42.5);
    expect(onAdjust).not.toHaveBeenCalled();
    expect(onRefuse).not.toHaveBeenCalled();
  });

  it("ajustar abre o campo e envia a carga digitada pelo usuário", async () => {
    const user = userEvent.setup();
    const { onAccept, onAdjust } = renderPanel(increase);

    await user.click(screen.getByRole("button", { name: "Ajustar carga" }));
    await user.type(screen.getByLabelText("Nova carga (kg)"), "45");
    await user.click(screen.getByRole("button", { name: "Confirmar ajuste" }));

    expect(onAdjust).toHaveBeenCalledExactlyOnceWith(45);
    expect(onAccept).not.toHaveBeenCalled();
  });

  it("ajustar rejeita carga acima de 500 kg com a mensagem de src/domain", async () => {
    const user = userEvent.setup();
    const { onAdjust } = renderPanel(increase);

    await user.click(screen.getByRole("button", { name: "Ajustar carga" }));
    await user.type(screen.getByLabelText("Nova carga (kg)"), "501");
    await user.click(screen.getByRole("button", { name: "Confirmar ajuste" }));

    expect(screen.getByRole("alert")).toHaveTextContent("carga deve estar entre 0 e 500 kg");
    expect(onAdjust).not.toHaveBeenCalled();
  });

  it("ajustar rejeita campo vazio", async () => {
    const user = userEvent.setup();
    const { onAdjust } = renderPanel(increase);

    await user.click(screen.getByRole("button", { name: "Ajustar carga" }));
    await user.click(screen.getByRole("button", { name: "Confirmar ajuste" }));

    expect(screen.getByRole("alert")).toHaveTextContent("carga deve estar entre 0 e 500 kg");
    expect(onAdjust).not.toHaveBeenCalled();
  });

  it("recusar chama a ação de recusa e não altera a carga", async () => {
    const user = userEvent.setup();
    const { onRefuse, onAccept, onAdjust } = renderPanel(increase);

    await user.click(screen.getByRole("button", { name: "Recusar sugestão" }));

    expect(onRefuse).toHaveBeenCalledOnce();
    expect(onAccept).not.toHaveBeenCalled();
    expect(onAdjust).not.toHaveBeenCalled();
  });
});

describe("SuggestionPanel: manutenção e ausência de sugestão", () => {
  it("sugestão de manutenção mostra o motivo, sem botões de decisão", () => {
    renderPanel({
      kind: "maintain",
      reason: "meta não cumprida nas duas últimas sessões: manter a carga",
    });
    expect(screen.getByText(/meta não cumprida/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Aceitar sugestão" })).toBeNull();
  });

  it("sem sugestão mostra o motivo vindo de src/domain", () => {
    renderPanel({
      kind: "none",
      reason: "sugestão suspensa após recusa: aguardando duas novas sessões finalizadas e válidas",
    });
    expect(screen.getByText(/suspensa após recusa/)).toBeInTheDocument();
  });

  it("não renderiza nada quando não há avaliação", () => {
    const { container } = render(
      <SuggestionPanel
        exerciseName="Supino reto"
        suggestion={null}
        onAccept={vi.fn()}
        onAdjust={vi.fn()}
        onRefuse={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
