// @vitest-environment jsdom
import type { Workout, WorkoutRun } from "@gymeasy/shared";
import { afterEach, describe, expect, it } from "vitest";
import {
  coachNotes,
  dismissNote,
  loadDismissals,
  sessionScore,
  visibleNotes,
  type CoachNote,
} from "../src/state/coach.js";

// Quarta-feira, 04/03/2026, meio-dia (horário do aparelho).
const NOW = new Date(2026, 2, 4, 12);

function daysAgo(days: number): Date {
  const date = new Date(NOW);
  date.setDate(date.getDate() - days);
  date.setHours(10, 0, 0, 0);
  return date;
}

interface SessionOptions {
  readonly workoutId?: string;
  /** Meta [séries, repetições, carga]; o padrão é sempre cumprida. */
  readonly target?: readonly [number, number, number];
}

let nextId = 0;
/** Uma execução com um exercício; cada série é [repetições, carga]. */
function session(
  exerciseId: string,
  when: Date,
  sets: readonly (readonly [number, number])[],
  { workoutId = "w-a", target = [1, 1, 0] }: SessionOptions = {},
): WorkoutRun {
  nextId++;
  return {
    id: `r-${String(nextId)}`,
    workoutId,
    workoutName: workoutId,
    startedAt: when.toISOString(),
    exercises: [
      {
        exerciseId,
        plannedSets: target[0],
        targetReps: target[1],
        targetLoadKg: target[2],
        sets: sets.map(([reps, loadKg], index) => ({ setNumber: index + 1, reps, loadKg })),
      },
    ],
  };
}

/** Sessões com 30 repetições: o desempenho é exatamente 2 × a carga. */
function scored(exerciseId: string, scores: readonly number[], lastDaysAgo = 3, gap = 3) {
  return scores.map((score, index) =>
    session(exerciseId, daysAgo(lastDaysAgo + (scores.length - 1 - index) * gap), [
      [30, score / 2],
    ]),
  );
}

const WORKOUTS: readonly Workout[] = [
  {
    id: "w-a",
    name: "Treino A",
    muscleGroup: "Peito",
    exercises: [
      { exerciseId: "supino", plannedSets: 3, targetReps: 10, targetLoadKg: 40 },
      { exerciseId: "crucifixo", plannedSets: 3, targetReps: 12, targetLoadKg: 10 },
    ],
  },
];

const ids = (runs: readonly WorkoutRun[]) => coachNotes(runs, WORKOUTS, NOW).map((note) => note.id);

describe("sessionScore", () => {
  it("usa a melhor série pelo 1RM estimado (Epley)", () => {
    expect(
      sessionScore([
        { setNumber: 1, reps: 10, loadKg: 40 },
        { setNumber: 2, reps: 5, loadKg: 50 },
      ]),
    ).toBeCloseTo(50 * (1 + 5 / 30));
  });

  it("séries sem carga não contam", () => {
    expect(sessionScore([{ setNumber: 1, reps: 20, loadKg: 0 }])).toBe(0);
  });
});

describe("estagnação", () => {
  it("3 sessões sem superar o melhor desempenho sugere trocas fora do treino", () => {
    const notes = coachNotes(scored("supino", [100, 110, 110, 108, 109]), WORKOUTS, NOW);
    const note = notes.find((item) => item.id === "stagnation:supino");
    expect(note?.text).toContain("sem evoluir há 3 sessões");
    expect(note?.text).toContain("Supino reto com halteres");
    expect(note?.text).toContain("Supino na máquina");
    expect(note?.text).not.toContain("Crucifixo");
  });

  it("se a última sessão superou, não há estagnação", () => {
    expect(ids(scored("supino", [100, 110, 110, 108, 120]))).not.toContain("stagnation:supino");
  });

  it("com só 3 sessões ainda não comenta", () => {
    expect(ids(scored("supino", [100, 100, 100]))).not.toContain("stagnation:supino");
  });

  it("exercício parado há mais de 21 dias não gera aviso", () => {
    expect(ids(scored("supino", [100, 110, 110, 108, 109], 30))).not.toContain("stagnation:supino");
  });

  it("o mesmo exercício em dois treinos soma as sessões", () => {
    const runs = [100, 100, 100, 100].map((score, index) =>
      session("supino", daysAgo(3 + (3 - index) * 3), [[30, score / 2]], {
        workoutId: index % 2 === 0 ? "w-a" : "w-b",
      }),
    );
    expect(ids(runs)).toContain("stagnation:supino");
  });

  it("exercício sem carga não gera estagnação nem evolução", () => {
    const runs = [0, 1, 2, 3, 4].map((index) =>
      session("flexao", daysAgo(3 + index * 3), [[20, 0]]),
    );
    expect(ids(runs)).toEqual([]);
  });
});

describe("abaixo da meta", () => {
  const below = (exerciseId: string, load: number) =>
    [8, 4].map((days) =>
      session(
        exerciseId,
        daysAgo(days),
        [
          [10, load],
          [8, load],
          [6, load],
        ],
        { target: [3, 10, load] },
      ),
    );

  it("em um exercício sugere reduzir para 90% da meta", () => {
    const notes = coachNotes(below("supino", 40), WORKOUTS, NOW);
    expect(notes.find((note) => note.id === "belowTarget:supino")?.text).toContain(
      "Reduza para 36 kg",
    );
  });

  it("em dois exercícios vira um aviso geral de cansaço", () => {
    const notes = coachNotes([...below("supino", 40), ...below("remada", 50)], WORKOUTS, NOW);
    const fatigue = notes.find((note) => note.id === "fatigue:geral");
    expect(fatigue?.text).toContain("Supino reto");
    expect(fatigue?.text).toContain("Remada curvada");
    expect(notes.some((note) => note.kind === "belowTarget")).toBe(false);
  });

  it("com muitos exercícios, cita 3 e resume o resto", () => {
    const ids = ["supino", "remada", "agachamento", "rosca", "leg-press"];
    const notes = coachNotes(
      ids.flatMap((id) => below(id, 40)),
      WORKOUTS,
      NOW,
    );
    const text = notes.find((note) => note.id === "fatigue:geral")?.text ?? "";
    expect(text).toMatch(/em [^:]+, [^:]+, [^:]+ e mais 2:/);
  });
});

describe("semana leve por tempo", () => {
  const weekly = (weeks: number) =>
    Array.from({ length: weeks }, (_, index) =>
      session("agachamento", daysAgo(index * 7), [[10, 60 + index]]),
    );

  it("7 semanas seguidas sugerem uma semana leve", () => {
    const note = coachNotes(weekly(7), WORKOUTS, NOW).find(
      (item) => item.id === "longStreak:geral",
    );
    expect(note?.text).toContain("7 semanas seguidas");
  });

  it("6 semanas ainda não", () => {
    expect(ids(weekly(6))).not.toContain("longStreak:geral");
  });
});

describe("evolução", () => {
  const evolution = (exerciseId: string, before: number, after: number) => [
    session(exerciseId, daysAgo(40), [[30, before / 2]]),
    session(exerciseId, daysAgo(5), [[30, after / 2]]),
  ];

  it("comemora ganho de 5% ou mais em 4 semanas", () => {
    const note = coachNotes(evolution("supino", 100, 110), WORKOUTS, NOW).find(
      (item) => item.id === "progress:supino",
    );
    expect(note?.text).toContain("+10%");
  });

  it("ganho de 4% não é comentado", () => {
    expect(ids(evolution("supino", 100, 104))).not.toContain("progress:supino");
  });

  it("só a maior evolução aparece", () => {
    const notes = coachNotes(
      [...evolution("supino", 100, 110), ...evolution("agachamento", 100, 120)],
      WORKOUTS,
      NOW,
    );
    expect(notes.filter((note) => note.kind === "progress").map((note) => note.id)).toEqual([
      "progress:agachamento",
    ]);
  });
});

describe("prioridade", () => {
  it("semana leve, depois estagnação, depois evolução", () => {
    const flatWeekly = Array.from({ length: 7 }, (_, index) =>
      session("supino", daysAgo(index * 7), [[30, 50]]),
    );
    const runs = [
      ...flatWeekly,
      session("agachamento", daysAgo(40), [[30, 50]]),
      session("agachamento", daysAgo(3), [[30, 60]]),
    ];
    expect(ids(runs)).toEqual(["longStreak:geral", "stagnation:supino", "progress:agachamento"]);
  });
});

describe("dispensas", () => {
  afterEach(() => {
    localStorage.clear();
  });

  const note = (id: string): CoachNote => ({ id, kind: "stagnation", text: id });

  it("Entendi esconde até a próxima segunda", () => {
    dismissNote(null, "stagnation:supino", false, new Date(2026, 0, 12, 10));
    const dismissals = loadDismissals(null);
    const notes = [note("stagnation:supino")];
    expect(visibleNotes(notes, dismissals, new Date(2026, 0, 18, 22))).toEqual([]);
    expect(visibleNotes(notes, dismissals, new Date(2026, 0, 19, 8))).toEqual(notes);
  });

  it("Não mostrar de novo esconde para sempre", () => {
    dismissNote(null, "progress:supino", true, new Date(2026, 0, 12, 10));
    expect(
      visibleNotes([note("progress:supino")], loadDismissals(null), new Date(2026, 6, 1)),
    ).toEqual([]);
  });

  it("JSON quebrado vira nenhuma dispensa", () => {
    localStorage.setItem("gymeasy.coach.local", "{");
    expect(loadDismissals(null)).toEqual({});
  });

  it("mostra no máximo 3", () => {
    const notes = ["a", "b", "c", "d", "e"].map(note);
    expect(visibleNotes(notes, {}, NOW)).toHaveLength(3);
  });
});

describe("correções da revisão", () => {
  it("exercício pulado (sem séries) não conta como abaixo da meta", () => {
    const skipped = [8, 4].map((days) =>
      session("crucifixo", daysAgo(days), [], { target: [3, 12, 10] }),
    );
    expect(ids(skipped)).toEqual([]);
  });

  it("meta pequena não sugere reduzir para a mesma carga", () => {
    const below = [8, 4].map((days) =>
      session("elevacao-lateral", daysAgo(days), [[6, 2]], { target: [3, 12, 2] }),
    );
    const text = coachNotes(below, WORKOUTS, NOW).find(
      (note) => note.id === "belowTarget:elevacao-lateral",
    )?.text;
    expect(text).toBeDefined();
    expect(text).not.toContain("Reduza para 2 kg");
  });

  it("depois de uma pausa longa, recuperando carga, não é estagnação", () => {
    const runs = [
      session("supino", daysAgo(90), [[30, 100]]),
      session("supino", daysAgo(85), [[30, 100]]),
      ...scored("supino", [100, 105, 110, 115]),
    ];
    expect(ids(runs)).not.toContain("stagnation:supino");
  });

  it("não comemora evolução de um exercício que está estagnado", () => {
    const runs = [
      session("supino", daysAgo(40), [[30, 40]]),
      ...scored("supino", [110, 110, 110, 110]),
    ];
    const found = ids(runs);
    expect(found).toContain("stagnation:supino");
    expect(found).not.toContain("progress:supino");
  });
});
