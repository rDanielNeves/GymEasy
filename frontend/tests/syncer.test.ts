// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, type Api } from "../src/api.js";
import { loadOutbox, loadSnapshot, saveOutbox, saveSnapshot } from "../src/state/outbox.js";
import type { Action } from "../src/state/store.js";
import { createSyncer, type SyncEvents } from "../src/state/syncer.js";
import { EMPTY_DATA, fakeApi } from "./fake-api.js";

const workout = { id: "w-1", name: "A", muscleGroup: "Peito", exercises: [] };
const run = {
  id: "r-1",
  workoutId: "w-1",
  workoutName: "A",
  startedAt: "2026-12-01T10:00:00.000Z",
  exercises: [],
};
const entry = { id: "m-1", type: "waist" as const, date: "2026-12-01", value: 80 };
const saveWorkout: Action = { type: "saveWorkout", workout };
const finishRun: Action = { type: "finishRun", run };
const addMeasurement: Action = { type: "addMeasurement", entry };

function events() {
  return {
    onPendingChange: vi.fn<SyncEvents["onPendingChange"]>(),
    onRejected: vi.fn<SyncEvents["onRejected"]>(),
    onSignedOut: vi.fn<SyncEvents["onSignedOut"]>(),
  };
}

afterEach(() => {
  localStorage.clear();
});

describe("sincronizador", () => {
  it("envia em ordem e esvazia a fila", async () => {
    const saveWorkoutMock = vi.fn<Api["saveWorkout"]>().mockResolvedValue(undefined);
    const saveRunMock = vi.fn<Api["saveRun"]>().mockResolvedValue(undefined);
    const api = fakeApi({ saveWorkout: saveWorkoutMock, saveRun: saveRunMock });
    const syncer = createSyncer(api, "u-1", events());
    syncer.enqueue(saveWorkout);
    syncer.enqueue(finishRun);
    await syncer.flush();

    expect(saveWorkoutMock.mock.invocationCallOrder[0]).toBeLessThan(
      saveRunMock.mock.invocationCallOrder[0] ?? 0,
    );
    expect(syncer.pending()).toBe(0);
    expect(loadOutbox("u-1")).toEqual([]);
  });

  it("sem rede, mantém e para na primeira", async () => {
    const saveWorkoutMock = vi
      .fn<Api["saveWorkout"]>()
      .mockRejectedValue(new ApiError("Sem conexão", 0));
    const api = fakeApi({ saveWorkout: saveWorkoutMock });
    const ev = events();
    const syncer = createSyncer(api, "u-1", ev);
    syncer.enqueue(saveWorkout);
    syncer.enqueue(finishRun);
    await syncer.flush();

    expect(api.saveRun).not.toHaveBeenCalled();
    expect(syncer.pending()).toBe(2);
    expect(ev.onPendingChange).toHaveBeenCalledWith(2, true);

    saveWorkoutMock.mockResolvedValue(undefined);
    await syncer.flush();
    expect(api.saveRun).toHaveBeenCalledWith(run);
    expect(syncer.pending()).toBe(0);
    expect(ev.onPendingChange).toHaveBeenLastCalledWith(0, false);
  });

  it("recusa do servidor descarta e avisa", async () => {
    const api = fakeApi({
      addMeasurement: vi.fn().mockRejectedValue(new ApiError("valor fora da faixa", 400)),
    });
    const ev = events();
    const syncer = createSyncer(api, "u-1", ev);
    syncer.enqueue(addMeasurement);
    await syncer.flush();

    expect(ev.onRejected).toHaveBeenCalledWith(addMeasurement, "valor fora da faixa");
    expect(loadOutbox("u-1")).toEqual([]);
  });

  it("409 em sessão conta como salvo", async () => {
    const api = fakeApi({ saveRun: vi.fn().mockRejectedValue(new ApiError("já existe", 409)) });
    const ev = events();
    const syncer = createSyncer(api, "u-1", ev);
    syncer.enqueue(finishRun);
    await syncer.flush();

    expect(loadOutbox("u-1")).toEqual([]);
    expect(ev.onRejected).not.toHaveBeenCalled();
  });

  it("401 guarda a fila e avisa", async () => {
    const api = fakeApi({ saveRun: vi.fn().mockRejectedValue(new ApiError("saia", 401)) });
    const ev = events();
    const syncer = createSyncer(api, "u-1", ev);
    syncer.enqueue(finishRun);
    await syncer.flush();

    expect(ev.onSignedOut).toHaveBeenCalled();
    expect(syncer.pending()).toBe(1);
  });

  it("atualiza o retrato só com o confirmado", async () => {
    saveSnapshot("u-1", EMPTY_DATA);
    const syncer = createSyncer(fakeApi(), "u-1", events());
    syncer.enqueue(addMeasurement);
    await syncer.flush();

    expect(loadSnapshot("u-1")?.measurements).toContainEqual(entry);
  });

  it("a fila sobrevive a recarregar", async () => {
    const api = fakeApi({
      saveRun: vi.fn().mockRejectedValue(new ApiError("Sem conexão", 0)),
    });
    const syncer = createSyncer(api, "u-1", events());
    syncer.enqueue(finishRun);
    await syncer.flush();

    expect(createSyncer(api, "u-1", events()).pending()).toBe(1);
  });

  it("depois de descartado, não envia nem grava a fila", async () => {
    let release!: () => void;
    const saveRunMock = vi.fn<Api["saveRun"]>(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const api = fakeApi({ saveRun: saveRunMock });
    const ev = events();
    const old = createSyncer(api, "u-1", ev);
    old.enqueue(finishRun);
    old.enqueue(addMeasurement);
    old.dispose();
    // Outro sincronizador (o atual) passou a cuidar da fila guardada.
    saveOutbox("u-1", [saveWorkout]);
    const callsBefore = ev.onPendingChange.mock.calls.length;

    release();
    await old.flush();

    expect(api.addMeasurement).not.toHaveBeenCalled();
    expect(loadOutbox("u-1")).toEqual([saveWorkout]);
    expect(ev.onPendingChange).toHaveBeenCalledTimes(callsBefore);
  });

  it("duas abas não apagam a fila uma da outra", async () => {
    const offline = fakeApi({
      addMeasurement: vi.fn<Api["addMeasurement"]>().mockRejectedValue(new ApiError("x", 0)),
    });
    const online = fakeApi();
    const tabA = createSyncer(online, "u-1", events());
    const tabB = createSyncer(offline, "u-1", events());

    tabB.enqueue(addMeasurement);
    await tabB.flush();
    tabA.enqueue(finishRun);
    await tabA.flush();

    // A fila é uma só no aparelho: a aba com conexão envia também o item da outra.
    expect(online.addMeasurement).toHaveBeenCalledWith(entry);
    expect(online.saveRun).toHaveBeenCalledWith(run);
    expect(loadOutbox("u-1")).toEqual([]);
  });

  it("flush durante outro flush não envia em paralelo", async () => {
    const api = fakeApi();
    const syncer = createSyncer(api, "u-1", events());
    syncer.enqueue(finishRun);
    await Promise.all([syncer.flush(), syncer.flush()]);

    expect(api.saveRun).toHaveBeenCalledTimes(1);
  });
});
