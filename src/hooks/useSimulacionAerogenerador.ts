import { useEffect, useMemo, useRef, useState } from "react";
import { calcularEstado, type SalidaAerogenerador } from "../physics/aerogenerador80s";
import type { AerogeneradorConfig } from "../physics/aerogenerador80s.config";

// Tiempo que el relé de protección de potencia inversa (relé 32) tarda en
// detectar el deslizamiento positivo sostenido y disparar. No es un
// parámetro eléctrico de la máquina (no va en AerogeneradorConfig): es un
// tiempo de temporización de la protección, ajustable acá.
const RELAY_DELAY_MS = 1000;

export interface SalidaSimulada extends SalidaAerogenerador {
  /** true mientras el relé 32 está temporizando el disparo (modo_motor
   * sostenido, todavía no desconectó). Útil para mostrar una cuenta
   * regresiva o indicador de "detectando falla" en la UI. */
  relayContandoRegresivo: boolean;
}

/**
 * Envuelve el motor de física puro (calcularEstado) con la única lógica con
 * memoria/tiempo de todo el proyecto: si la máquina entra en modo_motor y se
 * sostiene ahí, el relé 32 tarda RELAY_DELAY_MS en dispararla, tal como en
 * la realidad no es instantáneo. Si el viento vuelve a la zona de
 * generación antes de que dispare, el temporizador se cancela y nunca llega
 * a desconectar. Una vez disparado, queda latcheado en
 * "desconectado / proteccion_potencia_inversa" hasta que el viento vuelve a
 * un punto de operación de generación normal (simulando el recierre
 * automático una vez que la condición de falla desaparece).
 */
export function useSimulacionAerogenerador(
  config: AerogeneradorConfig,
  viento: number,
  relayDelayMs: number = RELAY_DELAY_MS,
): SalidaSimulada {
  const instantanea = useMemo(() => calcularEstado(config, viento), [config, viento]);
  const [disparado, setDisparado] = useState(false);
  const [armado, setArmado] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const enZonaDeFalla = instantanea.estado === "modo_motor";

    if (enZonaDeFalla && !disparado && timeoutRef.current === null) {
      setArmado(true);
      timeoutRef.current = window.setTimeout(() => {
        timeoutRef.current = null;
        setArmado(false);
        setDisparado(true);
      }, relayDelayMs);
    }

    if (!enZonaDeFalla && timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
      setArmado(false);
    }

    if (instantanea.estado === "generando" && disparado) {
      setDisparado(false);
    }
  }, [instantanea.estado, disparado, relayDelayMs]);

  // limpieza al desmontar
  useEffect(
    () => () => {
      if (timeoutRef.current !== null) clearTimeout(timeoutRef.current);
    },
    [],
  );

  if (disparado) {
    return {
      ...instantanea,
      estado: "desconectado",
      causaDesconexion: "proteccion_potencia_inversa",
      potenciaActiva_kW: 0,
      rpmRotor: 0,
      proteccionPotenciaInversa: true,
      relayContandoRegresivo: false,
    };
  }

  return { ...instantanea, relayContandoRegresivo: armado };
}
