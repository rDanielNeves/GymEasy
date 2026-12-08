import { describe, expect, it } from "vitest";
import {
  evaluateProgression,
  isSessionMet,
  type ExerciseProgressionConfig,
  type SessionRecord,
  type SessionStatus,
} from "../src/progression.js";

const upper: ExerciseProgressionConfig = {
  exerciseId: "supino",
  bodyPart: "upper",
  loadType: "total",
};

const lower: ExerciseProgressionConfig = {
  exerciseId: "agachamento",
  bodyPart: "lower",
  loadType: "total",
};

interface SessionOptions {
  readonly exerciseId?: string;
  readonly status?: SessionStatus;
  readonly reps?: readonly number[];
  readonly load?: number;
  readonly plannedSets?: number;
  readonly targetReps?: number;
  readonly targetLoadKg?: number;
}

/** Cria sessão no dia `day` de janeiro/2026. Por padrão: 3 séries de 10 reps a 40 kg, meta 10 × 40 kg. */
function session(id: string, day: number, options: SessionOptions = {}): SessionRecord {
  const reps = options.reps ?? [10, 10, 10];
  const load = options.load ?? 40;
  return {
    id,
    exerciseId: options.exerciseId ?? "supino",
    date: new Date(Date.UTC(2026, 0, day)),
    status: options.status ?? "finished",
    plannedSets: options.plannedSets ?? 3,
    targetReps: options.targetReps ?? 10,
    targetLoadKg: options.targetLoadKg ?? 40,
    sets: reps.map((r, index) => ({ setNumber: index + 1, reps: r, loadKg: load })),
  };
}

describe("isSessionMet", () => {
  it("é verdadeira quando todas as séries atingem reps e carga", () => {
    expect(isSessionMet(session("a", 1))).toBe(true);
  });

  it("é falsa quando uma série fica abaixo das reps", () => {
    expect(isSessionMet(session("a", 1, { reps: [10, 9, 10] }))).toBe(false);
  });

  it("é falsa quando falta uma série planejada", () => {
    expect(isSessionMet(session("a", 1, { reps: [10, 10] }))).toBe(false);
  });
});

describe("evaluateProgression: aumento e manutenção", () => {
  it("sugere aumento de 2,5 kg para membros superiores após duas sessões com meta cumprida", () => {
    const result = evaluateProgression(upper, [session("s1", 1), session("s2", 2)]);
    expect(result.suggestion).toMatchObject({ kind: "increase", suggestedLoadKg: 42.5 });
  });

  it("sugere aumento de 5 kg para membros inferiores", () => {
    const sessions = [
      session("s1", 1, { exerciseId: "agachamento", load: 100, targetLoadKg: 100 }),
      session("s2", 2, { exerciseId: "agachamento", load: 100, targetLoadKg: 100 }),
    ];
    const result = evaluateProgression(lower, sessions);
    expect(result.suggestion).toMatchObject({ kind: "increase", suggestedLoadKg: 105 });
  });

  it("usa o incremento configurado no exercício", () => {
    const result = evaluateProgression({ ...upper, incrementKg: 1 }, [
      session("s1", 1),
      session("s2", 2),
    ]);
    expect(result.suggestion).toMatchObject({ kind: "increase", suggestedLoadKg: 41 });
  });

  it("aplica o incremento na mesma unidade registrada para carga por halter/lado", () => {
    const perSide: ExerciseProgressionConfig = { ...upper, loadType: "per_side" };
    const sessions = [
      session("s1", 1, { load: 20, targetLoadKg: 20 }),
      session("s2", 2, { load: 20, targetLoadKg: 20 }),
    ];
    const result = evaluateProgression(perSide, sessions);
    // 20 kg por halter + 2,5 kg por halter = 22,5 kg por halter (sem conversão).
    expect(result.suggestion).toMatchObject({ kind: "increase", suggestedLoadKg: 22.5 });
  });

  it("sugere manutenção após duas sessões seguidas sem meta", () => {
    const result = evaluateProgression(upper, [
      session("s1", 1, { reps: [8, 8, 8] }),
      session("s2", 2, { reps: [8, 8, 8] }),
    ]);
    expect(result.suggestion.kind).toBe("maintain");
  });

  it("não sugere nada quando as duas últimas sessões têm resultado misto", () => {
    const result = evaluateProgression(upper, [
      session("s1", 1, { reps: [8, 8, 8] }),
      session("s2", 2),
    ]);
    expect(result.suggestion.kind).toBe("none");
  });

  it("não sugere nada com apenas uma sessão válida", () => {
    const result = evaluateProgression(upper, [session("s1", 1)]);
    expect(result.suggestion.kind).toBe("none");
  });

  it("não sugere aumento quando a sugestão ultrapassaria 500 kg", () => {
    const sessions = [
      session("s1", 1, { load: 499, targetLoadKg: 499 }),
      session("s2", 2, { load: 499, targetLoadKg: 499 }),
    ];
    const result = evaluateProgression(upper, sessions);
    expect(result.suggestion.kind).toBe("none");
  });
});

describe("evaluateProgression: bordas", () => {
  it("série faltando não conta como meta cumprida", () => {
    const sessions = [session("s1", 1, { reps: [10, 10] }), session("s2", 2, { reps: [10, 10] })];
    const result = evaluateProgression(upper, sessions);
    expect(result.suggestion.kind).toBe("maintain");
  });

  it("carga zero cumpre meta de carga zero (peso corporal)", () => {
    const sessions = [
      session("s1", 1, { load: 0, targetLoadKg: 0 }),
      session("s2", 2, { load: 0, targetLoadKg: 0 }),
    ];
    const result = evaluateProgression(upper, sessions);
    expect(result.suggestion).toMatchObject({ kind: "increase", suggestedLoadKg: 2.5 });
  });

  it("carga zero não cumpre meta de 40 kg", () => {
    const sessions = [session("s1", 1, { load: 0 }), session("s2", 2, { load: 0 })];
    const result = evaluateProgression(upper, sessions);
    expect(result.suggestion.kind).toBe("maintain");
  });

  it("considera datas em ordem cronológica, mesmo se recebidas fora de ordem", () => {
    // Cronologia: dia 1 não cumprida, dia 2 cumprida, dia 3 cumprida.
    const sessions = [session("s3", 3), session("s1", 1, { reps: [5, 5, 5] }), session("s2", 2)];
    const result = evaluateProgression(upper, sessions);
    expect(result.suggestion.kind).toBe("increase");
  });

  it("ignora sessão duplicada pelo mesmo id", () => {
    const sessions = [session("s1", 1), session("s1", 2), session("s2", 3)];
    const result = evaluateProgression(upper, sessions);
    expect(result.ignored).toContainEqual({ sessionId: "s1", reason: "sessão duplicada" });
    expect(result.suggestion.kind).toBe("increase");
  });

  it("ignora sessão duplicada com o mesmo instante e exercício", () => {
    const sessions = [session("s1", 1), session("s2", 1), session("s3", 2)];
    const result = evaluateProgression(upper, sessions);
    expect(result.ignored).toContainEqual({ sessionId: "s2", reason: "sessão duplicada" });
  });

  it("ignora sessões abandonadas e em andamento", () => {
    const sessions = [
      session("s1", 1),
      session("s2", 2, { status: "abandoned", reps: [1, 1, 1] }),
      session("s3", 3, { status: "in_progress", reps: [1, 1, 1] }),
      session("s4", 4),
    ];
    const result = evaluateProgression(upper, sessions);
    expect(result.ignored).toContainEqual({ sessionId: "s2", reason: "sessão abandonada" });
    expect(result.ignored).toContainEqual({ sessionId: "s3", reason: "sessão em andamento" });
    expect(result.suggestion.kind).toBe("increase");
  });

  it("ignora sessão com data inválida", () => {
    const broken = { ...session("s2", 2), date: new Date("invalida") };
    const result = evaluateProgression(upper, [session("s1", 1), broken]);
    expect(result.ignored[0]?.reason).toBe("sessão inválida: data inválida");
    expect(result.suggestion.kind).toBe("none");
  });

  it("ignora sessão com repetições fora do limite", () => {
    const result = evaluateProgression(upper, [
      session("s1", 1),
      session("s2", 2, { reps: [101, 10, 10] }),
    ]);
    expect(result.ignored[0]?.sessionId).toBe("s2");
    expect(result.suggestion.kind).toBe("none");
  });

  it("ignora sessões de outro exercício sem registrá-las como ignoradas", () => {
    const sessions = [
      session("s1", 1),
      session("outra", 2, { exerciseId: "rosca" }),
      session("s2", 3),
    ];
    const result = evaluateProgression(upper, sessions);
    expect(result.ignored).toHaveLength(0);
    expect(result.suggestion.kind).toBe("increase");
  });

  it("rejeita incremento configurado inválido", () => {
    const result = evaluateProgression({ ...upper, incrementKg: 0 }, [
      session("s1", 1),
      session("s2", 2),
    ]);
    expect(result.suggestion.kind).toBe("none");
  });
});

describe("evaluateProgression: recusa", () => {
  it("suspende a sugestão após recusa até haver duas novas sessões válidas", () => {
    const sessions = [session("s1", 1), session("s2", 2), session("s3", 3)];
    const result = evaluateProgression(upper, sessions, {
      refusedAt: new Date(Date.UTC(2026, 0, 2)),
    });
    expect(result.suggestion.kind).toBe("none");
    expect(result.suggestion.reason).toContain("suspensa após recusa");
  });

  it("volta a sugerir após duas novas sessões finalizadas e válidas", () => {
    const sessions = [session("s1", 1), session("s2", 2), session("s3", 3), session("s4", 4)];
    const result = evaluateProgression(upper, sessions, {
      refusedAt: new Date(Date.UTC(2026, 0, 2)),
    });
    expect(result.suggestion).toMatchObject({ kind: "increase", suggestedLoadKg: 42.5 });
  });

  it("não conta sessões abandonadas ou inválidas como novas após a recusa", () => {
    const sessions = [
      session("s1", 1),
      session("s2", 2),
      session("s3", 3, { status: "abandoned" }),
      session("s4", 4, { reps: [0, 10, 10] }),
    ];
    const result = evaluateProgression(upper, sessions, {
      refusedAt: new Date(Date.UTC(2026, 0, 2)),
    });
    expect(result.suggestion.kind).toBe("none");
    expect(result.suggestion.reason).toContain("suspensa após recusa");
  });
});
