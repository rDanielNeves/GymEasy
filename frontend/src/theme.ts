// Paleta do tema escuro. Os mesmos valores estão em styles.css (variáveis CSS).
// Os testes em tests/web/theme.test.ts verificam o contraste WCAG AA.

export const palette = {
  background: "#0a0a0a",
  surface: "#141414",
  surfaceRaised: "#1c1c1c",
  field: "#0f0f0f",
  fieldBorder: "#7a7a7a",
  border: "#2e2e2e",
  text: "#ffffff",
  textMuted: "#b3b3b3",
  accent: "#e10600",
  accentText: "#ffffff",
  focus: "#ff4d47",
} as const;

function channelToLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** Luminância relativa (WCAG) de uma cor hexadecimal #rrggbb. */
export function relativeLuminance(hex: string): number {
  const red = Number.parseInt(hex.slice(1, 3), 16);
  const green = Number.parseInt(hex.slice(3, 5), 16);
  const blue = Number.parseInt(hex.slice(5, 7), 16);
  return (
    0.2126 * channelToLinear(red) + 0.7152 * channelToLinear(green) + 0.0722 * channelToLinear(blue)
  );
}

/** Razão de contraste WCAG entre duas cores hexadecimais (de 1 a 21). */
export function contrastRatio(first: string, second: string): number {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}
