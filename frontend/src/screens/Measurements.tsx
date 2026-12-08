import { useId, useState, type SyntheticEvent } from "react";
import { MEASUREMENT_RANGES, validateMeasurement, type MeasurementType } from "@gymeasy/shared";
import { useStore } from "../state/store.js";
import type { MeasurementEntry } from "../state/types.js";
import { ConfirmDelete } from "./ConfirmDelete.js";
import { HowTo } from "./HowTo.js";
import { LineChart, type ChartPoint } from "./LineChart.js";

const LABELS: Readonly<Record<MeasurementType, string>> = {
  body_weight: "Peso corporal",
  waist: "Cintura",
  arm: "Braço",
};

const TYPES = Object.keys(LABELS) as MeasurementType[];

function formatDate(isoDay: string): string {
  const [year, month, day] = isoDay.split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1).toLocaleDateString("pt-BR");
}

function toPoints(entries: readonly MeasurementEntry[], type: MeasurementType): ChartPoint[] {
  return entries
    .filter((entry) => entry.type === type)
    .map((entry) => ({
      time: Date.parse(entry.date),
      value: entry.value,
      label: entry.date,
    }));
}

export function Measurements() {
  const { state, dispatch, now } = useStore();
  const idPrefix = useId();
  const today = now().toISOString().slice(0, 10);

  const [type, setType] = useState<MeasurementType>("body_weight");
  const [date, setDate] = useState(today);
  const [valueText, setValueText] = useState("");
  const [errors, setErrors] = useState<readonly string[]>([]);
  const [secondType, setSecondType] = useState<MeasurementType>("waist");

  const range = MEASUREMENT_RANGES[type];
  const sorted = [...state.measurements].sort((a, b) => b.date.localeCompare(a.date));

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const problems: string[] = [];
    const value = valueText.trim() === "" ? Number.NaN : Number(valueText.replace(",", "."));
    const valueMessage = validateMeasurement(type, value);
    if (valueMessage) problems.push(valueMessage);
    if (date === "") problems.push("Informe a data da medida.");
    if (date > today) problems.push("A data não pode ser posterior a hoje.");

    if (problems.length > 0) {
      setErrors(problems);
      return;
    }
    dispatch({
      type: "addMeasurement",
      entry: { id: crypto.randomUUID(), type, date, value },
    });
    setErrors([]);
    setValueText("");
  }

  return (
    <section>
      <h2>Medidas corporais</h2>
      <HowTo
        steps={[
          "Escolha o tipo de medida e a data.",
          "Digite o valor: peso em kg; cintura e braço em cm.",
          "Salve e acompanhe a evolução nos gráficos abaixo.",
        ]}
      />

      <form className="card" onSubmit={handleSubmit} noValidate>
        {errors.length > 0 ? (
          <div role="alert" className="error">
            <p>Corrija antes de salvar:</p>
            <ul>
              {errors.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="field">
          <label htmlFor={`${idPrefix}-type`}>Tipo de medida</label>
          <select
            id={`${idPrefix}-type`}
            value={type}
            onChange={(event) => {
              setType(event.target.value as MeasurementType);
            }}
          >
            {TYPES.map((item) => (
              <option key={item} value={item}>
                {LABELS[item]}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor={`${idPrefix}-date`}>Data da medida</label>
          <input
            id={`${idPrefix}-date`}
            type="date"
            value={date}
            max={today}
            onChange={(event) => {
              setDate(event.target.value);
            }}
          />
        </div>

        <div className="field">
          <label htmlFor={`${idPrefix}-value`}>Valor ({range.unit})</label>
          <input
            id={`${idPrefix}-value`}
            type="number"
            inputMode="decimal"
            step="0.1"
            aria-describedby={`${idPrefix}-value-hint`}
            value={valueText}
            onChange={(event) => {
              setValueText(event.target.value);
            }}
          />
          <p id={`${idPrefix}-value-hint`} className="hint">
            Entre {String(range.min)} e {String(range.max)} {range.unit}. Use ponto para decimais.
          </p>
        </div>

        <button type="submit">Salvar medida</button>
      </form>

      <section className="charts" aria-label="Gráficos de evolução">
        <LineChart
          title={`${LABELS.body_weight} (kg)`}
          unit="kg"
          points={toPoints(state.measurements, "body_weight")}
        />
        <div className="field">
          <label htmlFor={`${idPrefix}-second`}>Medida do segundo gráfico</label>
          <select
            id={`${idPrefix}-second`}
            value={secondType}
            onChange={(event) => {
              setSecondType(event.target.value as MeasurementType);
            }}
          >
            <option value="waist">Cintura</option>
            <option value="arm">Braço</option>
          </select>
        </div>
        <LineChart
          title={`${LABELS[secondType]} (${MEASUREMENT_RANGES[secondType].unit})`}
          unit={MEASUREMENT_RANGES[secondType].unit}
          points={toPoints(state.measurements, secondType)}
        />
      </section>

      <h3>Registros</h3>
      {sorted.length === 0 ? <p>Nenhuma medida registrada.</p> : null}
      <ul className="list">
        {sorted.map((entry) => (
          <li key={entry.id} className="card">
            <strong>{LABELS[entry.type]}</strong>
            <span>
              {entry.value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}{" "}
              {MEASUREMENT_RANGES[entry.type].unit}
            </span>
            <span className="muted">{formatDate(entry.date)}</span>
            <div className="actions">
              <ConfirmDelete
                what={`a medida de ${LABELS[entry.type].toLowerCase()} de ${formatDate(entry.date)}`}
                onConfirm={() => {
                  dispatch({ type: "deleteMeasurement", measurementId: entry.id });
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
