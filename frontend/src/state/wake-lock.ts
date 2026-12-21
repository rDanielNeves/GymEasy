import { useEffect } from "react";

/**
 * Mantém a tela acesa enquanto o componente estiver aberto. O celular solta a
 * trava ao sair do app, então ela é pedida de novo na volta. Onde não há
 * suporte (ou com a bateria fraca), a tela apaga normalmente.
 */
export function useWakeLock(): void {
  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
    let active = true;
    let lock: WakeLockSentinel | null = null;

    async function acquire() {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (active) lock = next;
        else await next.release();
      } catch {
        // Recusado pelo aparelho: segue sem a trava.
      }
    }
    const handleVisibility = () => {
      void acquire();
    };

    void acquire();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibility);
      void lock?.release().catch(() => undefined);
    };
  }, []);
}
