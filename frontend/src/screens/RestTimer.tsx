import { useEffect, useRef, useState, type ChangeEvent } from "react";

const DEFAULT_SECONDS = 90;
const MIN_SECONDS = 1;
const MAX_SECONDS = 600;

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

interface RestTimerProps {
  /** Chamado ao fim do descanso, se o aviso sonoro estiver ligado. */
  readonly playSound?: () => void;
}

export function RestTimer({ playSound = playBeep }: RestTimerProps) {
  const [seconds, setSeconds] = useState(DEFAULT_SECONDS);
  const [remaining, setRemaining] = useState(DEFAULT_SECONDS);
  const [running, setRunning] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [status, setStatus] = useState("");
  const [durationError, setDurationError] = useState<string | null>(null);

  // Refs espelham o estado para o intervalo ler valores atuais sem reagendar efeitos.
  const intervalRef = useRef<number | null>(null);
  const remainingRef = useRef(DEFAULT_SECONDS);
  const soundRef = useRef(false);

  useEffect(() => {
    const interval = intervalRef;
    return () => {
      if (interval.current !== null) window.clearInterval(interval.current);
    };
  }, []);

  function setRemainingValue(value: number) {
    remainingRef.current = value;
    setRemaining(value);
  }

  function stopInterval() {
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
    intervalRef.current = window.setInterval(() => {
      const next = remainingRef.current - 1;
      setRemainingValue(Math.max(next, 0));
      if (next <= 0) {
        stopInterval();
        setRunning(false);
        setStatus("Descanso concluído.");
        if (soundRef.current) playSound();
      }
    }, 1000);
  }

  function handlePause() {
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
    const valid = Number.isInteger(value) && value >= MIN_SECONDS && value <= MAX_SECONDS;
    if (!valid) {
      setDurationError(
        `Use um valor inteiro de ${String(MIN_SECONDS)} a ${String(MAX_SECONDS)} segundos.`,
      );
      return;
    }
    setDurationError(null);
    setSeconds(value);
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
          defaultValue={DEFAULT_SECONDS}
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
          }}
        />
        Aviso sonoro ao fim do descanso
      </label>
    </section>
  );
}
