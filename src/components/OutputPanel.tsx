import type { SalidaSimulada } from "../hooks/useSimulacionAerogenerador";

interface Props {
  salida: SalidaSimulada;
}

function etiquetaEstado(salida: SalidaSimulada): string {
  if (salida.estado === "generando") return "Generando";
  if (salida.estado === "modo_motor") return "Consumiendo de la red (modo motor)";

  switch (salida.causaDesconexion) {
    case "viento_insuficiente":
      return "Desconectado — viento insuficiente";
    case "viento_excesivo":
      return "Desconectado — viento excesivo (cut-out)";
    case "proteccion_potencia_inversa":
      return "Desconectado — disparo por protección de potencia inversa (relé 32)";
    default:
      return "Desconectado";
  }
}

export default function OutputPanel({ salida }: Props) {
  return (
    <div className="panel output-panel">
      <div className={`estado-pill estado-${salida.estado}`}>
        <span className="estado-dot" />
        {etiquetaEstado(salida)}
      </div>

      {salida.relayContandoRegresivo && (
        <div className="alerta-timing">⏱ Relé 32 detectando deslizamiento positivo…</div>
      )}

      {salida.proteccionPotenciaInversa && (
        <div className="alerta-proteccion">
          ⚠ Protección de potencia inversa activada — desconexión automática
        </div>
      )}

      <div className="power-hero">
        <span className="power-hero-label">Potencia activa</span>
        <span className="power-hero-value tabular">
          {salida.potenciaActiva_kW.toFixed(1)}
          <span className="power-hero-unit">kW</span>
        </span>
      </div>

      <div className="output-grid">
        <div className="output-item">
          <span className="output-label">Potencia reactiva</span>
          <span className="output-value tabular">{salida.potenciaReactiva_kVAR.toFixed(1)} kVAR</span>
        </div>
        <div className="output-item">
          <span className="output-label">Factor de potencia</span>
          <span className="output-value tabular">{salida.factorPotencia.toFixed(3)}</span>
        </div>
        <div className="output-item">
          <span className="output-label">RPM rotor</span>
          <span className="output-value tabular">{salida.rpmRotor.toFixed(2)}</span>
        </div>
        <div className="output-item">
          <span className="output-label">RPM generador</span>
          <span className="output-value tabular">{salida.rpmGenerador.toFixed(0)}</span>
        </div>
        <div className="output-item">
          <span className="output-label">Deslizamiento</span>
          <span className="output-value tabular">{(salida.deslizamiento * 100).toFixed(2)} %</span>
        </div>
        <div className="output-item">
          <span className="output-label">Cp instantáneo</span>
          <span className="output-value tabular">{salida.cpInstantaneo.toFixed(3)}</span>
        </div>
        <div className="output-item">
          <span className="output-label">Pérdidas</span>
          <span className="output-value tabular">{salida.perdidas_kW.toFixed(1)} kW</span>
        </div>
      </div>
    </div>
  );
}
