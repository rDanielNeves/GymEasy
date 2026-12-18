import type { KeyboardEvent, ReactNode } from "react";
import { MUSCLES, type MuscleId } from "@gymeasy/shared";
import { LEVEL_LABEL } from "../state/bodymap.js";
import type { MuscleStatus } from "../state/muscles.js";
import { ARM_BODY, ARM_MUSCLES, ARM_TURN, BACK, BODY, FRONT } from "./body-shapes.js";

interface BodyFigureProps {
  readonly statuses: readonly MuscleStatus[];
  readonly selected: MuscleId | null;
  readonly onSelect: (muscle: MuscleId) => void;
}

/** Largura de uma vista (frente ou costas) no viewBox, com folga para as mãos. */
const VIEW_W = 228;
const VIEW_X = -14;

export function muscleName(id: MuscleId): string {
  return MUSCLES.find((muscle) => muscle.id === id)?.name ?? id;
}

export function describeMuscle(status: MuscleStatus): string {
  return `${muscleName(status.muscle)}: ${String(status.sets)} séries, ${String(status.percent)}%, ${LEVEL_LABEL[status.level]}`;
}

/**
 * Boneco anatômico de frente e de costas. Cada músculo recebe um botão acessível uma única vez
 * (metade esquerda da primeira vista em que aparece); as outras cópias são clicáveis, mas ficam
 * fora da leitura de tela.
 */
export function BodyFigure({ statuses, selected, onSelect }: BodyFigureProps) {
  const statusOf = (id: MuscleId) => statuses.find((item) => item.muscle === id);
  const named = new Set<MuscleId>();

  function muscle(id: MuscleId, d: string, key: string, accessible: boolean): ReactNode {
    const status = statusOf(id);
    if (!status) return null;
    const className = `muscle level-${status.level}${selected === id ? " is-selected" : ""}`;
    const select = () => {
      onSelect(id);
    };
    if (!accessible) {
      return <path key={key} d={d} className={className} aria-hidden="true" onClick={select} />;
    }
    return (
      <path
        key={key}
        d={d}
        className={className}
        role="button"
        tabIndex={0}
        aria-label={describeMuscle(status)}
        aria-pressed={selected === id}
        onClick={select}
        onKeyDown={(event: KeyboardEvent<SVGPathElement>) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            select();
          }
        }}
      />
    );
  }

  function half(shapes: Partial<Record<MuscleId, string>>, view: string, mirrored: boolean) {
    const entries = Object.entries(shapes) as [MuscleId, string][];
    const draw = (list: [MuscleId, string][]) =>
      list.map(([id, d]) => {
        const accessible = !mirrored && !named.has(id);
        if (accessible) named.add(id);
        return muscle(id, d, `${view}-${mirrored ? "r" : "l"}-${id}`, accessible);
      });
    const body = (arm: boolean) =>
      BODY.map((d, index) =>
        ARM_BODY.has(index) === arm ? <path key={index} d={d} className="silhouette" /> : null,
      );
    // Silhueta do braço por baixo do tronco; músculos do tronco antes dos do braço, para o
    // teclado percorrer o corpo de cima para baixo e só depois os braços.
    const arm = entries.filter(([id]) => ARM_MUSCLES.has(id));
    const chosen = entries.find(([id]) => id === selected);
    return (
      <>
        <g transform={ARM_TURN}>{body(true)}</g>
        {body(false)}
        {draw(entries.filter(([id]) => !ARM_MUSCLES.has(id)))}
        <g transform={ARM_TURN}>{draw(arm)}</g>
        {chosen ? (
          // Contorno por cima de tudo: os vizinhos desenhados depois não o escondem.
          <path
            d={chosen[1]}
            className="muscle-outline"
            transform={ARM_MUSCLES.has(chosen[0]) ? ARM_TURN : undefined}
            aria-hidden="true"
          />
        ) : null}
      </>
    );
  }

  function view(shapes: Partial<Record<MuscleId, string>>, name: string, offset: number) {
    return (
      <g transform={`translate(${String(offset)} 0)`}>
        {half(shapes, name, false)}
        <g transform="translate(200 0) scale(-1 1)">{half(shapes, name, true)}</g>
        <text x={100} y={466} textAnchor="middle" aria-hidden="true">
          {name}
        </text>
      </g>
    );
  }

  return (
    <svg
      className="body-figure"
      viewBox={`${String(VIEW_X)} 0 ${String(VIEW_W * 2)} 476`}
      role="group"
      aria-label="Boneco de frente e de costas"
    >
      {view(FRONT, "Frente", 0)}
      {view(BACK, "Costas", VIEW_W)}
    </svg>
  );
}
