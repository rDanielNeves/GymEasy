// Envia a fila de alterações ao servidor, em ordem, tentando de novo quando a
// conexão falha. Uma alteração só sai da fila quando o servidor a confirma.
import type { Api } from "../api.js";
import {
  applyActions,
  classifyFailure,
  loadOutbox,
  loadSnapshot,
  saveOutbox,
  saveSnapshot,
  storageWorks,
  type SendOutcome,
} from "./outbox.js";
import type { Action } from "./store.js";
import { persistAction } from "./sync.js";

export interface SyncEvents {
  onPendingChange(pending: number, offline: boolean): void;
  onRejected(action: Action, message: string): void;
  onSignedOut(): void;
}

export interface Syncer {
  /** Grava na fila e dispara o envio. */
  enqueue(action: Action): void;
  /** Envia em ordem; para na primeira falha de rede ou sessão expirada. */
  flush(): Promise<void>;
  pending(): number;
  /** Para de enviar e de gravar a fila; outro sincronizador assume. */
  dispose(): void;
}

export function createSyncer(api: Api, userId: string, events: SyncEvents): Syncer {
  // A fila guardada é a fonte da verdade: outras abas do mesmo aparelho também
  // gravam nela. Sem armazenamento, a fila vive só na memória desta aba.
  const persistent = storageWorks();
  let memory: Action[] = loadOutbox(userId);
  let offline = false;
  let running: Promise<void> | null = null;
  let disposed = false;
  const stopped = () => disposed;

  function read(): Action[] {
    return persistent ? loadOutbox(userId) : memory;
  }

  function write(queue: Action[]): void {
    memory = queue;
    saveOutbox(userId, queue);
    events.onPendingChange(queue.length, offline);
  }

  /** Tira a ação da fila; diz se ela ainda estava lá (outra aba pode já ter tirado). */
  function remove(action: Action): boolean {
    const queue = read();
    const key = JSON.stringify(action);
    const index = queue.findIndex((item) => JSON.stringify(item) === key);
    if (index === -1) {
      events.onPendingChange(queue.length, offline);
      return false;
    }
    write([...queue.slice(0, index), ...queue.slice(index + 1)]);
    return true;
  }

  async function send(action: Action): Promise<{ outcome: SendOutcome; message: string }> {
    try {
      await persistAction(api, action);
      return { outcome: "sent", message: "" };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { outcome: classifyFailure(action, error), message };
    }
  }

  async function run(): Promise<void> {
    events.onPendingChange(read().length, offline);
    for (;;) {
      const action = read()[0];
      if (stopped() || action === undefined) return;
      const { outcome, message } = await send(action);
      if (stopped()) return;
      if (outcome === "retry") {
        offline = true;
        events.onPendingChange(read().length, offline);
        return;
      }
      if (outcome === "signedOut") {
        events.onSignedOut();
        return;
      }
      offline = false;
      if (!remove(action)) continue;
      if (outcome === "sent") {
        const snapshot = loadSnapshot(userId);
        if (snapshot) saveSnapshot(userId, applyActions(snapshot, [action]));
      } else {
        events.onRejected(action, message);
      }
    }
  }

  function flush(): Promise<void> {
    running ??= run().finally(() => {
      running = null;
    });
    return running;
  }

  return {
    enqueue(action) {
      if (stopped()) return;
      write([...read(), action]);
      void flush();
    },
    flush,
    pending: () => read().length,
    dispose() {
      disposed = true;
    },
  };
}
