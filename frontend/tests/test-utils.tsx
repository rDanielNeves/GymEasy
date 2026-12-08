import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { createSampleState } from "../src/state/sample-data.js";
import { StoreProvider } from "../src/state/store.js";
import type { AppState } from "../src/state/types.js";

/** Data fixa usada nos testes: depois das sessões e medidas de exemplo. */
export const FIXED_NOW = new Date("2026-01-10T12:00:00.000Z");

export function sampleState(): AppState {
  return createSampleState(new Date(FIXED_NOW));
}

export function renderWithStore(ui: ReactElement, state: AppState = sampleState()) {
  return render(
    <StoreProvider initialState={state} now={() => new Date(FIXED_NOW)}>
      {ui}
    </StoreProvider>,
  );
}
