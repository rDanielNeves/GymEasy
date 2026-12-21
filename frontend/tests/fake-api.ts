import type { FamilyOverview, UserData, UserProfile } from "@gymeasy/shared";
import { vi } from "vitest";
import type { Api } from "../src/api.js";

export const EMPTY_DATA: UserData = {
  workouts: [],
  runs: [],
  measurements: [],
  decidedAt: {},
  notes: {},
};
export const ANA: UserProfile = {
  id: "u-1",
  name: "Ana",
  email: "ana@exemplo.com",
  isAdmin: false,
};
export const EMPTY_FAMILY: FamilyOverview = { members: [], invites: [] };
const CODE = { token: "codigo-123", expiresAt: "2026-12-24T12:00:00.000Z" };

/** Api falsa: por padrão ninguém está logado e tudo salva com sucesso. */
export function fakeApi(overrides: Partial<Api> = {}) {
  const api = {
    me: vi.fn<Api["me"]>().mockResolvedValue(null),
    register: vi.fn<Api["register"]>().mockResolvedValue(ANA),
    resetPassword: vi.fn<Api["resetPassword"]>().mockResolvedValue(ANA),
    login: vi.fn<Api["login"]>().mockResolvedValue(ANA),
    logout: vi.fn<Api["logout"]>().mockResolvedValue(undefined),
    loadData: vi.fn<Api["loadData"]>().mockResolvedValue(EMPTY_DATA),
    saveWorkout: vi.fn<Api["saveWorkout"]>().mockResolvedValue(undefined),
    saveRun: vi.fn<Api["saveRun"]>().mockResolvedValue(undefined),
    addMeasurement: vi.fn<Api["addMeasurement"]>().mockResolvedValue(undefined),
    decideLoad: vi.fn<Api["decideLoad"]>().mockResolvedValue(undefined),
    saveNote: vi.fn<Api["saveNote"]>().mockResolvedValue(undefined),
    deleteWorkout: vi.fn<Api["deleteWorkout"]>().mockResolvedValue(undefined),
    deleteRun: vi.fn<Api["deleteRun"]>().mockResolvedValue(undefined),
    deleteMeasurement: vi.fn<Api["deleteMeasurement"]>().mockResolvedValue(undefined),
    updateProfile: vi.fn<Api["updateProfile"]>().mockResolvedValue(ANA),
    changePassword: vi.fn<Api["changePassword"]>().mockResolvedValue(undefined),
    deleteAccount: vi.fn<Api["deleteAccount"]>().mockResolvedValue(undefined),
    family: vi.fn<Api["family"]>().mockResolvedValue(EMPTY_FAMILY),
    createInvite: vi.fn<Api["createInvite"]>().mockResolvedValue(CODE),
    cancelInvite: vi.fn<Api["cancelInvite"]>().mockResolvedValue(undefined),
    createResetLink: vi.fn<Api["createResetLink"]>().mockResolvedValue(CODE),
    ...overrides,
  };
  return api;
}
