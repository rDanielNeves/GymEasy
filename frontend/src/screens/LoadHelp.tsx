import { useId, useState } from "react";
import { formatLoad, type LoadType } from "@gymeasy/shared";
import {
  BAR_WEIGHTS_KG,
  loadBarKg,
  platesPerSide,
  saveBarKg,
  usesBar,
  warmupSets,
} from "../state/gym-help.js";

interface LoadHelpProps {
  readonly exerciseId: string;
  readonly loadType: LoadType;
  /** Carga da próxima série. */
  readonly loadKg: number;
}

function describePlates(loadKg: number, barKg: number): string {
  const setup = platesPerSide(loadKg, barKg);
  if (!setup) return "A carga é menor que o peso da barra.";
  if (setup.plates.length === 0) return "Só a barra, sem anilhas.";
  const plates = setup.plates.map((plate) => formatPlate(plate)).join(" + ");
  const exact = Math.abs(setup.totalKg - loadKg) < 0.01;
  return `De cada lado: ${plates} kg${exact ? "" : ` (dá ${formatLoad(setup.totalKg, "kg")}, o mais perto)`}`;
}

/** 1,25 não pode virar 1,3. */
const formatPlate = (plate: number) => plate.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

/** Aquecimento sugerido e, com barra, as anilhas de cada lado. Fica recolhido. */
export function LoadHelp({ exerciseId, loadType, loadKg }: LoadHelpProps) {
  const id = useId();
  const bar = usesBar(exerciseId);
  const [barKg, setBarKg] = useState(loadBarKg);
  const warmup = warmupSets(loadKg, loadType, bar ? barKg : 0);
  if (!bar && warmup.length === 0) return null;

  return (
    <details className="load-help">
      <summary>{bar ? "Aquecimento e anilhas" : "Aquecimento"}</summary>
      <p className="hint">Antes de {formatLoad(loadKg, "kg")}, sem contar como série:</p>
      <p>
        {warmup.length > 0
          ? warmup.map((set) => `${String(set.reps)}×${formatLoad(set.loadKg, "kg")}`).join(", ")
          : "Carga leve: não precisa de aquecimento."}
      </p>
      {bar ? (
        <>
          <div className="field">
            <label htmlFor={id}>Peso da barra</label>
            <select
              id={id}
              value={String(barKg)}
              onChange={(event) => {
                const value = Number(event.target.value);
                saveBarKg(value);
                setBarKg(value);
              }}
            >
              {BAR_WEIGHTS_KG.map((weight) => (
                <option key={weight} value={String(weight)}>
                  {formatLoad(weight, "kg")}
                </option>
              ))}
            </select>
          </div>
          <p>{describePlates(loadKg, barKg)}</p>
          <p className="hint">A conta considera a carga com a barra incluída.</p>
        </>
      ) : null}
    </details>
  );
}
