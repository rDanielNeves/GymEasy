// Conversões são usadas somente para exibição. Os valores são armazenados em kg.

export type DisplayUnit = "kg" | "lb";

const LB_PER_KG = 2.20462262185;

const displayFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function kgToLb(kg: number): number {
  return kg * LB_PER_KG;
}

export function formatLoad(loadKg: number, unit: DisplayUnit): string {
  const value = unit === "kg" ? loadKg : kgToLb(loadKg);
  return `${displayFormat.format(value)} ${unit}`;
}
