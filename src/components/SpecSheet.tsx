import { CONFIG_DEFAULT, type AerogeneradorConfig } from "../physics/aerogenerador80s.config";

interface Props {
  config: AerogeneradorConfig;
  onChange: (config: AerogeneradorConfig) => void;
}

interface CampoNumerico {
  key: keyof AerogeneradorConfig;
  label: string;
  unidad: string;
  step: number;
  min: number;
  /** Factor de escala solo de UI: el campo se edita en esta unidad y se
   * convierte a la unidad interna del config al guardar (p. ej. % -> fracción). */
  escala?: number;
  decimales?: number;
}

const CAMPOS: CampoNumerico[] = [
  { key: "capacidadNominal_kW", label: "Capacidad nominal", unidad: "kW", step: 10, min: 1 },
  { key: "numeroPolos", label: "Número de polos", unidad: "polos", step: 2, min: 2 },
  { key: "relacionCaja", label: "Relación de caja (1:N)", unidad: "", step: 1, min: 1 },
  {
    key: "deslizamientoNominal",
    label: "Deslizamiento nominal",
    unidad: "%",
    step: 0.1,
    min: 0.1,
    escala: 100,
    decimales: 1,
  },
  { key: "radioPala_m", label: "Radio de pala", unidad: "m", step: 0.5, min: 1 },
  { key: "cpMaximo", label: "Cp máximo", unidad: "", step: 0.01, min: 0.05, decimales: 2 },
  { key: "vientoMinimoArranque_ms", label: "Viento mínimo de arranque", unidad: "m/s", step: 0.5, min: 0 },
  { key: "vientoCutIn_ms", label: "Viento cut-in", unidad: "m/s", step: 0.5, min: 0 },
  { key: "vientoNominal_ms", label: "Viento nominal", unidad: "m/s", step: 0.5, min: 0 },
  { key: "vientoCutOut_ms", label: "Viento cut-out", unidad: "m/s", step: 0.5, min: 0 },
];

export default function SpecSheet({ config, onChange }: Props) {
  return (
    <details className="panel spec-sheet" open>
      <summary>Ficha técnica (editable)</summary>

      <p className="spec-sheet-hint">
        Generador asíncrono, jaula de ardilla, {config.numeroPolos} polos. Cambiá cualquier valor
        para probar tu propio diseño.
      </p>

      <dl>
        {CAMPOS.map((campo) => {
          const escala = campo.escala ?? 1;
          const valorMostrado = Number((config[campo.key] as number) * escala).toFixed(
            campo.decimales ?? (Number.isInteger(campo.step) ? 0 : 1),
          );

          return (
            <div className="spec-row spec-row-editable" key={campo.key}>
              <label htmlFor={`spec-${campo.key}`}>{campo.label}</label>
              <span className="spec-input-group">
                <input
                  id={`spec-${campo.key}`}
                  className="tabular"
                  type="number"
                  step={campo.step}
                  min={campo.min}
                  value={valorMostrado}
                  onChange={(e) => {
                    const v = e.target.valueAsNumber;
                    if (Number.isNaN(v)) return;
                    onChange({ ...config, [campo.key]: v / escala });
                  }}
                />
                {campo.unidad && <span className="spec-unit">{campo.unidad}</span>}
              </span>
            </div>
          );
        })}
      </dl>

      <button type="button" className="spec-reset" onClick={() => onChange(CONFIG_DEFAULT)}>
        Restablecer valores por defecto
      </button>
    </details>
  );
}
