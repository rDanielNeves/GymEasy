import type {
  FamilyOverview,
  LoadDecisionInput,
  MeasurementEntry,
  OneTimeCode,
  UserData,
  UserProfile,
  Workout,
  WorkoutRun,
} from "@gymeasy/shared";

/** Erro devolvido pela API, com a mensagem pronta para mostrar ao usuário. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface Api {
  me(): Promise<UserProfile | null>;
  /** invite: código do convite; só a primeira conta do app dispensa. */
  register(name: string, email: string, password: string, invite?: string): Promise<UserProfile>;
  /** Define a nova senha a partir de um link do administrador e já entra. */
  resetPassword(token: string, newPassword: string): Promise<UserProfile>;
  login(email: string, password: string): Promise<UserProfile>;
  logout(): Promise<void>;
  loadData(): Promise<UserData>;
  saveWorkout(workout: Workout): Promise<void>;
  saveRun(run: WorkoutRun): Promise<void>;
  addMeasurement(entry: MeasurementEntry): Promise<void>;
  decideLoad(decision: LoadDecisionInput): Promise<void>;
  /** Texto vazio apaga a anotação. */
  saveNote(exerciseId: string, text: string): Promise<void>;
  deleteWorkout(id: string): Promise<void>;
  deleteRun(id: string): Promise<void>;
  deleteMeasurement(id: string): Promise<void>;
  updateProfile(name: string): Promise<UserProfile>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  deleteAccount(password: string): Promise<void>;
  family(): Promise<FamilyOverview>;
  createInvite(): Promise<OneTimeCode>;
  cancelInvite(id: string): Promise<void>;
  createResetLink(memberId: string): Promise<OneTimeCode>;
}

type Fetch = typeof fetch;

export function createApi(fetchFn: Fetch = (...args) => fetch(...args)): Api {
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await fetchFn(`/api${path}`, {
        method,
        credentials: "same-origin",
        headers: body === undefined ? {} : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError("Sem conexão com o servidor. Verifique sua internet.", 0);
    }
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: unknown } | null;
      const message =
        typeof payload?.error === "string" ? payload.error : "Algo deu errado. Tente novamente.";
      throw new ApiError(message, response.status);
    }
    if (response.status === 204 || response.status === 201) {
      const text = await response.text();
      return (text === "" ? undefined : JSON.parse(text)) as T;
    }
    return (await response.json()) as T;
  }

  return {
    async me() {
      try {
        return await call<UserProfile>("GET", "/auth/me");
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    register: (name, email, password, invite) =>
      call("POST", "/auth/register", { name, email, password, invite }),
    resetPassword: (token, newPassword) => call("POST", "/auth/reset", { token, newPassword }),
    login: (email, password) => call("POST", "/auth/login", { email, password }),
    logout: () => call("POST", "/auth/logout"),
    loadData: () => call("GET", "/data"),
    saveWorkout: ({ id, ...workout }) => call("PUT", `/workouts/${id}`, workout),
    saveRun: (run) => call("POST", "/runs", run),
    addMeasurement: (entry) => call("POST", "/measurements", entry),
    decideLoad: (decision) => call("POST", "/decisions", decision),
    saveNote: (exerciseId, text) =>
      call("PUT", `/notes/${encodeURIComponent(exerciseId)}`, { text }),
    deleteWorkout: (id) => call("DELETE", `/workouts/${id}`),
    deleteRun: (id) => call("DELETE", `/runs/${id}`),
    deleteMeasurement: (id) => call("DELETE", `/measurements/${id}`),
    updateProfile: (name) => call("PATCH", "/auth/me", { name }),
    changePassword: (currentPassword, newPassword) =>
      call("PUT", "/auth/password", { currentPassword, newPassword }),
    deleteAccount: (password) => call("DELETE", "/auth/me", { password }),
    family: () => call("GET", "/family"),
    createInvite: () => call("POST", "/family/invites"),
    cancelInvite: (id) => call("DELETE", `/family/invites/${id}`),
    createResetLink: (memberId) => call("POST", `/family/members/${memberId}/reset`),
  };
}
