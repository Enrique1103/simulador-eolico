import { describe, expect, it } from "vitest";
import { CONFIG_DEFAULT } from "./aerogenerador80s.config";
import { calcularEstado, potenciaElectricaW } from "./aerogenerador80s";

// Valores de referencia impresos por motor_fisica_80s.py (config default,
// tolerancia amplia porque Python usa brentq y acá usamos bisección). Sólo
// cubren la banda "generando" y el cut-out: la banda de bajo viento fue
// rediseñada respecto del script Python (ver tests de estado más abajo) y
// ya no comparte esos valores de referencia.
const REFERENCIA = [
  { v: 8, estado: "generando", p: 9.7, rpmRotor: 30.01, slip: -0.0002, cp: 0.026 },
  { v: 13, estado: "generando", p: 628.5, rpmRotor: 30.47, slip: -0.0157, cp: 0.4 },
  { v: 16, estado: "generando", p: 648.0, rpmRotor: 30.8, slip: -0.0267, cp: 0.365 },
  { v: 20, estado: "generando", p: 648.0, rpmRotor: 31.14, slip: -0.0382, cp: 0.267 },
  { v: 25, estado: "generando", p: 648.0, rpmRotor: 31.32, slip: -0.0439, cp: 0.157 },
] as const;

describe("calcularEstado — paridad numérica con motor_fisica_80s.py (banda generando)", () => {
  for (const ref of REFERENCIA) {
    it(`v=${ref.v} m/s -> estado=${ref.estado}, P≈${ref.p} kW`, () => {
      const out = calcularEstado(CONFIG_DEFAULT, ref.v);
      expect(out.estado).toBe(ref.estado);
      expect(out.potenciaActiva_kW).toBeCloseTo(ref.p, 0);
      expect(out.rpmRotor).toBeCloseTo(ref.rpmRotor, 1);
      expect(out.deslizamiento).toBeCloseTo(ref.slip, 3);
      expect(out.cpInstantaneo).toBeCloseTo(ref.cp, 2);
      expect(out.causaDesconexion).toBeNull();
    });
  }
});

describe("calcularEstado — comportamiento físico", () => {
  it("la potencia crece con el viento dentro del rango de diseño (cut-in a nominal)", () => {
    const vientos = [9, 10, 11, 12, 13];
    const potencias = vientos.map((v) => calcularEstado(CONFIG_DEFAULT, v).potenciaActiva_kW);
    for (let i = 1; i < potencias.length; i++) {
      expect(potencias[i]).toBeGreaterThan(potencias[i - 1]);
    }
  });

  it("por debajo de vientoMinimoArranque_ms, el sistema ni intenta acoplar (desconectado / viento insuficiente)", () => {
    const out = calcularEstado(CONFIG_DEFAULT, CONFIG_DEFAULT.vientoMinimoArranque_ms - 0.5);
    expect(out.estado).toBe("desconectado");
    expect(out.causaDesconexion).toBe("viento_insuficiente");
    expect(out.potenciaActiva_kW).toBe(0);
    expect(out.rpmRotor).toBe(0);
  });

  it("por encima de vientoCutOut_ms, desconectado / viento excesivo", () => {
    const out = calcularEstado(CONFIG_DEFAULT, CONFIG_DEFAULT.vientoCutOut_ms + 0.5);
    expect(out.estado).toBe("desconectado");
    expect(out.causaDesconexion).toBe("viento_excesivo");
    expect(out.potenciaActiva_kW).toBe(0);
  });

  it("en la banda intermedia (entre viento mínimo de arranque y cut-in), el equilibrio de deslizamiento no existe -> modo_motor", () => {
    // Con el config default (arranque=3, cutIn=8), esta banda cae, por ej,
    // en v=5: el rotor gira cerca del sincronismo con λ demasiado alto para
    // el Cp calibrado, sin torque para sostener un deslizamiento negativo.
    const v = (CONFIG_DEFAULT.vientoMinimoArranque_ms + CONFIG_DEFAULT.vientoCutIn_ms) / 2;
    const out = calcularEstado(CONFIG_DEFAULT, v);
    expect(out.estado).toBe("modo_motor");
    expect(out.causaDesconexion).toBeNull();
    expect(out.proteccionPotenciaInversa).toBe(true);
    expect(out.potenciaActiva_kW).toBeLessThan(0);
  });

  it("justo por debajo de vientoMinimoArranque_ms es 'viento_insuficiente', no 'modo_motor' (el sistema no llega a intentar el cálculo de equilibrio)", () => {
    const out = calcularEstado(CONFIG_DEFAULT, CONFIG_DEFAULT.vientoMinimoArranque_ms - 0.01);
    expect(out.estado).toBe("desconectado");
    expect(out.causaDesconexion).toBe("viento_insuficiente");
  });

  it("un deslizamiento positivo forzado en la curva par-deslizamiento produce potencia negativa (convención de modo motor)", () => {
    const p = potenciaElectricaW(CONFIG_DEFAULT.deslizamientoNominal, CONFIG_DEFAULT);
    expect(p).toBeLessThan(0);
  });
});
