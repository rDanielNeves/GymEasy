import type { KeyboardEvent, ReactNode } from "react";
import { LEVEL_LABEL, type GroupStatus } from "../state/bodymap.js";

interface BodyFigureProps {
  readonly statuses: readonly GroupStatus[];
  readonly selected: string | null;
  readonly onSelect: (group: string) => void;
}

// Boneco desenhado à mão: frente à esquerda, costas à direita (deslocadas em BACK_X).
// Cada grupo muscular é um conjunto de formas pintadas pelo nível de séries da semana.
const BACK_X = 100;

type Shape =
  | { readonly kind: "rect"; x: number; y: number; w: number; h: number; r?: number }
  | { readonly kind: "ellipse"; cx: number; cy: number; rx: number; ry: number };

const rect = (x: number, y: number, w: number, h: number, r = 6): Shape => ({
  kind: "rect",
  x,
  y,
  w,
  h,
  r,
});
const ellipse = (cx: number, cy: number, rx: number, ry: number): Shape => ({
  kind: "ellipse",
  cx,
  cy,
  rx,
  ry,
});

function shift(shapes: readonly Shape[], dx: number): Shape[] {
  return shapes.map((shape) =>
    shape.kind === "rect" ? { ...shape, x: shape.x + dx } : { ...shape, cx: shape.cx + dx },
  );
}

const arms = (y: number, h: number) => [rect(8, y, 11, h, 5), rect(71, y, 11, h, 5)];
const legs = [rect(29, 112, 15, 78), rect(46, 112, 15, 78)];

/** Partes sem grupo (cabeça, antebraços, quadril), sempre neutras. */
const NEUTRAL: Shape[] = [
  ellipse(45, 16, 11, 13),
  rect(6, 84, 10, 28, 5),
  rect(74, 84, 10, 28, 5),
  rect(29, 98, 32, 12, 4),
];

const FRONT: Record<string, Shape[]> = {
  Ombros: [ellipse(22, 42, 11, 8), ellipse(68, 42, 11, 8)],
  Peito: [rect(28, 36, 34, 24)],
  Bíceps: arms(52, 30),
  Abdômen: [rect(32, 62, 26, 34, 5)],
  Pernas: legs,
};

const BACK: Record<string, Shape[]> = {
  Costas: [rect(26, 34, 38, 50)],
  Tríceps: arms(50, 32),
  Glúteos: [ellipse(37, 98, 9, 9), ellipse(53, 98, 9, 9)],
  Pernas: [rect(29, 110, 15, 80), rect(46, 110, 15, 80)],
};

/** Ombros das costas: só desenho, o grupo é o da frente. */
const BACK_NEUTRAL: Shape[] = [...NEUTRAL, ellipse(22, 40, 10, 7), ellipse(68, 40, 10, 7)];

function draw(shapes: readonly Shape[], dx: number): ReactNode[] {
  return shift(shapes, dx).map((shape, index) =>
    shape.kind === "rect" ? (
      <rect key={index} x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={shape.r} />
    ) : (
      <ellipse key={index} cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} />
    ),
  );
}

export function describeStatus(status: GroupStatus): string {
  return `${status.group}: ${String(status.sets)} séries, ${String(status.percent)}%, ${LEVEL_LABEL[status.level]}`;
}

/** Boneco de frente e de costas; tocar num grupo o seleciona. */
export function BodyFigure({ statuses, selected, onSelect }: BodyFigureProps) {
  function region(group: string, shapes: readonly Shape[], dx: number, duplicate: boolean) {
    const status = statuses.find((item) => item.group === group);
    if (!status) return null;
    const className = `region level-${status.level}${selected === group ? " is-selected" : ""}`;
    const select = () => {
      onSelect(group);
    };
    if (duplicate) {
      // Segunda vista do mesmo grupo (Pernas): clicável, mas fora da leitura de tela.
      return (
        <g key={`${group}-${String(dx)}`} className={className} aria-hidden="true" onClick={select}>
          {draw(shapes, dx)}
        </g>
      );
    }
    return (
      <g
        key={`${group}-${String(dx)}`}
        className={className}
        role="button"
        tabIndex={0}
        aria-label={describeStatus(status)}
        aria-pressed={selected === group}
        onClick={select}
        onKeyDown={(event: KeyboardEvent<SVGGElement>) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            select();
          }
        }}
      >
        {draw(shapes, dx)}
      </g>
    );
  }

  return (
    <svg className="body-figure" viewBox="0 0 190 206" aria-label="Boneco de frente e de costas">
      <g className="neutral" aria-hidden="true">
        {draw(NEUTRAL, 0)}
        {draw(BACK_NEUTRAL, BACK_X)}
      </g>
      {Object.entries(FRONT).map(([group, shapes]) => region(group, shapes, 0, false))}
      {Object.entries(BACK).map(([group, shapes]) => region(group, shapes, BACK_X, group in FRONT))}
      <text x={45} y={203} textAnchor="middle" aria-hidden="true">
        Frente
      </text>
      <text x={45 + BACK_X} y={203} textAnchor="middle" aria-hidden="true">
        Costas
      </text>
    </svg>
  );
}
