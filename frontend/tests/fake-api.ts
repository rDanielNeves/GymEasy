import type { UserData, UserProfile } from "@gymeasy/shared";
import { vi } from "vitest";
import type { Api } from "../src/api.js";

export const EMPTY_DATA: UserData = { workouts: [], runs: [], measurements: [], decidedAt: {} };
export const ANA: UserProfile = { id: "u-1", name: "Ana", email: "ana@exemplo.com" };

/** Api falsa: por padrão ninguém está logado e tudo salva com sucesso. */
export function fakeApi(overrides: Partial<Api> = {}) {
  const api = {
    me: vi.fn<Api["me"]>().mockResolvedValue(null),
    register: vi.fn<Api["register"]>().mockResolvedValue(ANA),
    login: vi.fn<Api["login"]>().mockResolvedValue(ANA),
    logout: vi.fn<Api["logout"]>().mockResolvedValue(undefined),
    loadData: vi.fn<Api["loadData"]>().mockResolvedValue(EMPTY_DATA),
    saveWorkout: vi.fn<Api["saveWorkout"]>().mockResolvedValue(undefined),
    saveRun: vi.fn<Api["saveRun"]>().mockResolvedValue(undefined),
    addMeasurement: vi.fn<Api["addMeasurement"]>().mockResolvedValue(undefined),
    decideLoad: vi.fn<Api["decideLoad"]>().mockResolvedValue(undefined),
    ...overrides,
  };
  return api;
}
