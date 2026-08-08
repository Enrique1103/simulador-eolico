// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { CONFIG_DEFAULT } from "../physics/aerogenerador80s.config";
import { useSimulacionAerogenerador } from "./useSimulacionAerogenerador";

const DELAY_MS = 1000;
// viento en la banda intermedia (arranque..cutIn) del config default: sin
// equilibrio de deslizamiento negativo -> modo_motor instantáneo.
const VIENTO_FALLA = (CONFIG_DEFAULT.vientoMinimoArranque_ms + CONFIG_DEFAULT.vientoCutIn_ms) / 2;
const VIENTO_GENERANDO = CONFIG_DEFAULT.vientoNominal_ms;

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useSimulacionAerogenerador — retardo del relé 32", () => {
  it("entra en modo_motor de inmediato y arma el temporizador, sin desconectar todavía", () => {
    const { result } = renderHook(() =>
      useSimulacionAerogenerador(CONFIG_DEFAULT, VIENTO_FALLA, DELAY_MS),
    );

    expect(result.current.estado).toBe("modo_motor");
    expect(result.current.relayContandoRegresivo).toBe(true);
    expect(result.current.proteccionPotenciaInversa).toBe(true);
  });

  it("dispara a desconectado/proteccion_potencia_inversa recién después del retardo", () => {
    const { result } = renderHook(() =>
      useSimulacionAerogenerador(CONFIG_DEFAULT, VIENTO_FALLA, DELAY_MS),
    );

    act(() => vi.advanceTimersByTime(DELAY_MS - 1));
    expect(result.current.estado).toBe("modo_motor");

    act(() => vi.advanceTimersByTime(2));
    expect(result.current.estado).toBe("desconectado");
    expect(result.current.causaDesconexion).toBe("proteccion_potencia_inversa");
    expect(result.current.relayContandoRegresivo).toBe(false);
    expect(result.current.potenciaActiva_kW).toBe(0);
  });

  it("si el viento vuelve a la zona de generación antes del retardo, cancela el disparo (nunca desconecta)", () => {
    const { result, rerender } = renderHook(
      ({ viento }) => useSimulacionAerogenerador(CONFIG_DEFAULT, viento, DELAY_MS),
      { initialProps: { viento: VIENTO_FALLA } },
    );

    expect(result.current.estado).toBe("modo_motor");

    act(() => vi.advanceTimersByTime(DELAY_MS / 2));
    rerender({ viento: VIENTO_GENERANDO });
    expect(result.current.estado).toBe("generando");

    // si el temporizador no se hubiera cancelado, acá dispararía igual
    act(() => vi.advanceTimersByTime(DELAY_MS));
    expect(result.current.estado).toBe("generando");
  });

  it("una vez disparado, permanece desconectado hasta que el viento vuelve a generar (recierre automático)", () => {
    const { result, rerender } = renderHook(
      ({ viento }) => useSimulacionAerogenerador(CONFIG_DEFAULT, viento, DELAY_MS),
      { initialProps: { viento: VIENTO_FALLA } },
    );

    act(() => vi.advanceTimersByTime(DELAY_MS + 1));
    expect(result.current.estado).toBe("desconectado");
    expect(result.current.causaDesconexion).toBe("proteccion_potencia_inversa");

    // aunque el viento baje a la zona de "viento insuficiente", sigue
    // latcheado por la protección, no cambia de causa por su cuenta
    rerender({ viento: 0 });
    expect(result.current.causaDesconexion).toBe("proteccion_potencia_inversa");

    // recién vuelve a la normalidad cuando el viento sostiene generación real
    rerender({ viento: VIENTO_GENERANDO });
    expect(result.current.estado).toBe("generando");
    expect(result.current.causaDesconexion).toBeNull();
  });
});
