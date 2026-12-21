import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type Ref,
} from "react";
import {
  isValidRest,
  loadRestPreferences,
  MAX_SECONDS,
  MIN_SECONDS,
  saveRestPreferences,
} from "../state/rest-preferences.js";

/** Só para redesenhar: o tempo vem do relógio, não da contagem de intervalos. */
const TICK_MS = 250;
const FINISHED = "Descanso concluído.";

/** Bipe curto com Web Audio. Ignorado quando o navegador não suporta. */
export function playBeep(): void {
  if (!("AudioContext" in window)) return;
  try {
    const context = new window.AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.frequency.value = 880;
    oscillator.start();
    oscillator.stop(context.currentTime + 0.4);
  } catch {
    // Sem permissão de áudio: o aviso visual continua disponível.
  }
}

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export interface RestTimerHandle {
  /** Começa um descanso novo, do tempo cheio. */
  restart: () => void;
  /** Para e volta ao tempo cheio. */
  reset: () => void;
}

interface RestTimerProps {
  readonly ref?: Ref<RestTimerHandle>;
  /** Chamado ao fim do descanso, se o aviso sonoro estiver ligado. */
  readonly playSound?: () => void;
}

export function RestTimer({ ref, playSound = playBeep }: RestTimerProps) {
  const [saved] = useState(loadRestPreferences);
  const [seconds, setSeconds] = useState(saved.seconds);
  const [remaining, setRemaining] = useState(saved.seconds);
  const [running, setRunning] = useState(false);
  const [soundOn, setSoundOn] = useState(saved.sound);
  const [status, setStatus] = useState("");
  const [durationError, setDurationError] = useState<string | null>(null);

  // Refs espelham o estado para o intervalo ler valores atuais sem reagendar efeitos.
  const intervalRef = useRef<number | null>(null);
  const remainingRef = useRef(saved.seconds);
  const soundRef = useRef(saved.sound);
  /** Hora em que o descanso termina (ms); null quando parado. */
  const endsAtRef = useRef<number | null>(null);
  const tickRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    tickRef.current = tick;
  });

  useEffect(() => {
    const interval = intervalRef;
    // Com a tela apagada o celular congela os intervalos: ao voltar, acerta na hora.
    const handleVisibility = () => {
      tickRef.current();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      if (interval.current !== null) window.clearInterval(interval.current);
    };
  }, []);

  useImperativeHandle(ref, () => ({
    restart() {
      setRemainingValue(seconds);
      handleStart();
    },
    reset: handleReset,
  }));

  function setRemainingValue(value: number) {
    remainingRef.current = value;
    setRemaining(value);
  }

  function stopInterval() {
    endsAtRef.current = null;
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }

  function handleStart() {
    if (remainingRef.current <= 0) setRemainingValue(seconds);
    setStatus("");
    setRunning(true);
    stopInterval();
    endsAtRef.current = Date.now() + remainingRef.current * 1000;
    intervalRef.current = window.setInterval(() => {
      tickRef.current();
    }, TICK_MS);
  }

  function tick() {
    if (endsAtRef.current === null) return;
    const next = Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000));
    setRemainingValue(next);
    if (next > 0) return;
    stopInterval();
    setRunning(false);
    setStatus(FINISHED);
    if (soundRef.current) playSound();
  }

  function handlePause() {
    tick();
    if (endsAtRef.current === null) return; // terminou neste instante
    stopInterval();
    setRunning(false);
    setStatus("Pausado.");
  }

  function handleReset() {
    stopInterval();
    setRunning(false);
    setStatus("");
    setRemainingValue(seconds);
  }

  function handleDurationChange(event: ChangeEvent<HTMLInputElement>) {
    const text = event.target.value.trim();
    const value = text === "" ? Number.NaN : Number(text);
    if (!isValidRest(value)) {
      setDurationError(
        `Use um valor inteiro de ${String(MIN_SECONDS)} a ${String(MAX_SECONDS)} segundos.`,
      );
      return;
    }
    setDurationError(null);
    setSeconds(value);
    saveRestPreferences({ seconds: value, sound: soundRef.current });
    if (!running) setRemainingValue(value);
  }

  const resuming = !running && remaining > 0 && remaining < seconds;

  return (
    <section className="rest-timer" aria-labelledby="rest-timer-title">
      <h3 id="rest-timer-title">Descanso entre séries</h3>
      <p className="timer" aria-live="polite">
        {formatClock(remaining)}
      </p>
      <p className="status" aria-live="polite">
        {status}
      </p>

      <div className="actions">
        {running ? (
          <button type="button" onClick={handlePause}>
            Pausar
          </button>
        ) : (
          <button type="button" onClick={handleStart}>
            {resuming ? "Continuar" : "Iniciar"}
          </button>
        )}
        <button type="button" className="secondary" onClick={handleReset}>
          Reiniciar
        </button>
      </div>

      <div className="field">
        <label htmlFor="rest-duration">Duração do descanso (segundos)</label>
        <input
          id="rest-duration"
          type="number"
          inputMode="numeric"
          min={MIN_SECONDS}
          max={MAX_SECONDS}
          defaultValue={saved.seconds}
          aria-describedby="rest-duration-hint rest-duration-error"
          onChange={handleDurationChange}
        />
        <p id="rest-duration-hint" className="hint">
          De 1 a 600 segundos. Padrão: 90.
        </p>
        {durationError ? (
          <p id="rest-duration-error" role="alert" className="error">
            {durationError}
          </p>
        ) : null}
      </div>

      <label className="check">
        <input
          type="checkbox"
          checked={soundOn}
          onChange={(event) => {
            soundRef.current = event.target.checked;
            setSoundOn(event.target.checked);
            saveRestPreferences({ seconds, sound: event.target.checked });
          }}
        />
        Aviso sonoro ao fim do descanso
      </label>

      {/* Sempre à vista, porque as séries ficam longe do timer. Leitores de tela já ouvem o de cima. */}
      {running || status === FINISHED ? (
        <p className={running ? "rest-pill" : "rest-pill finished"} aria-hidden="true">
          {running ? `Descanso ${formatClock(remaining)}` : "Hora da próxima série"}
        </p>
      ) : null}
    </section>
  );
}
