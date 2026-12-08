export interface ChartPoint {
  /** Instante em milissegundos (para ordenar e posicionar no eixo horizontal). */
  readonly time: number;
  readonly value: number;
  readonly label: string;
}

interface LineChartProps {
  readonly title: string;
  readonly unit: string;
  readonly points: readonly ChartPoint[];
}

const WIDTH = 320;
const HEIGHT = 140;
const PADDING = 16;

const numberFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** Gráfico de linha simples em SVG, com resumo em texto para leitores de tela. */
export function LineChart({ title, unit, points }: LineChartProps) {
  const sorted = [...points].sort((a, b) => a.time - b.time);
  if (sorted.length < 2) {
    return (
      <div className="chart">
        <h3>{title}</h3>
        <p className="hint">Registre pelo menos duas medidas para ver a evolução.</p>
      </div>
    );
  }

  const times = sorted.map((point) => point.time);
  const values = sorted.map((point) => point.value);
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);

  const x = (time: number) =>
    PADDING + ((time - minTime) / (maxTime - minTime || 1)) * (WIDTH - 2 * PADDING);
  const y = (value: number) =>
    HEIGHT - PADDING - ((value - minValue) / (maxValue - minValue || 1)) * (HEIGHT - 2 * PADDING);

  const polyline = sorted.map((point) => `${String(x(point.time))},${String(y(point.value))}`);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const change = (last?.value ?? 0) - (first?.value ?? 0);
  const summary = `${title}: de ${numberFormat.format(first?.value ?? 0)} ${unit} para ${numberFormat.format(last?.value ?? 0)} ${unit}`;

  return (
    <figure className="chart">
      <h3>{title}</h3>
      <svg
        viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
        role="img"
        aria-label={summary}
        preserveAspectRatio="none"
      >
        <polyline className="chart-line" points={polyline.join(" ")} fill="none" />
        {sorted.map((point) => (
          <circle
            key={`${point.label}-${String(point.time)}`}
            className="chart-dot"
            cx={x(point.time)}
            cy={y(point.value)}
            r={4}
          />
        ))}
      </svg>
      <figcaption>
        {summary}. Variação: {change > 0 ? "+" : ""}
        {numberFormat.format(change)} {unit}.
      </figcaption>
    </figure>
  );
}
