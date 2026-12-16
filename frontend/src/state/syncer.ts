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
  const queue: Action[] = loadOutbox(userId);
  let offline = false;
  let running: Promise<void> | null = null;
  let disposed = false;
  const stopped = () => disposed;

  function changed(): void {
    saveOutbox(userId, queue);
    events.onPendingChange(queue.length, offline);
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
    for (;;) {
      const action = queue[0];
      if (stopped() || action === undefined) return;
      const { outcome, message } = await send(action);
      if (stopped()) return;
      if (outcome === "retry") {
        offline = true;
        events.onPendingChange(queue.length, offline);
        return;
      }
      if (outcome === "signedOut") {
        events.onSignedOut();
        return;
      }
      queue.shift();
      offline = false;
      if (outcome === "sent") {
        const snapshot = loadSnapshot(userId);
        if (snapshot) saveSnapshot(userId, applyActions(snapshot, [action]));
      } else {
        events.onRejected(action, message);
      }
      changed();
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
      queue.push(action);
      changed();
      void flush();
    },
    flush,
    pending: () => queue.length,
    dispose() {
      disposed = true;
    },
  };
}
