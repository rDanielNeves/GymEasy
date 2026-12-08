import { describe, expect, it } from "vitest";
import { formatLoad, kgToLb } from "../src/units.js";

describe("kgToLb", () => {
  it("converte kg para lb", () => {
    expect(kgToLb(100)).toBeCloseTo(220.462, 2);
  });

  it("zero continua zero", () => {
    expect(kgToLb(0)).toBe(0);
  });
});

describe("formatLoad", () => {
  it("exibe em kg sem conversão", () => {
    expect(formatLoad(12.5, "kg")).toBe("12,5 kg");
  });

  it("exibe em lb somente para apresentação", () => {
    expect(formatLoad(100, "lb")).toBe("220,5 lb");
  });
});
