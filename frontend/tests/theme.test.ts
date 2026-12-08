import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, palette } from "../src/theme.js";

const AA_TEXT = 4.5;
const AA_NON_TEXT = 3;

describe("contraste WCAG AA do tema escuro", () => {
  it.each([
    ["texto principal sobre o fundo", palette.text, palette.background],
    ["texto principal sobre a superfície", palette.text, palette.surface],
    ["texto secundário sobre a superfície", palette.textMuted, palette.surface],
    ["texto secundário sobre a superfície elevada", palette.textMuted, palette.surfaceRaised],
    ["texto dos campos", palette.text, palette.field],
    ["texto do botão vermelho", palette.accentText, palette.accent],
  ])("%s tem contraste de pelo menos 4,5:1", (_label, foreground, background) => {
    expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each([
    ["anel de foco sobre o fundo", palette.focus, palette.background],
    ["borda dos campos sobre o fundo do campo", palette.fieldBorder, palette.field],
  ])("%s tem contraste de pelo menos 3:1", (_label, foreground, background) => {
    expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(AA_NON_TEXT);
  });

  it("as variáveis CSS usam as mesmas cores de theme.ts", () => {
    const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
    expect(css).toContain(`--bg: ${palette.background};`);
    expect(css).toContain(`--surface: ${palette.surface};`);
    expect(css).toContain(`--accent: ${palette.accent};`);
    expect(css).toContain(`--field-border: ${palette.fieldBorder};`);
  });
});
