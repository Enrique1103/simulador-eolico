// Motor de física — Aerogenerador clásico (años 80-90)
// Generador asíncrono, jaula de ardilla, conexión directa a la red, stall pasivo.
//
// Traducción fiel de motor_fisica_80s.py — misma cadena de cálculo, mismas
// fórmulas y calibraciones, mismos resultados numéricos para los mismos
// inputs. Funciones puras, sin dependencias de UI ni de Three.js.

import { F_RED_HZ, type AerogeneradorConfig } from "./aerogenerador80s.config";

export type EstadoAerogenerador = "generando" | "desconectado" | "modo_motor";

// "proteccion_potencia_inversa" nunca lo produce calcularEstado directamente
// (es un resultado instantáneo, sin memoria): lo asigna la capa de simulación
// con temporización (useSimulacionAerogenerador) cuando el relé 32 dispara
// después de sostenerse en modo_motor. Acá se declara igual porque es parte
// de la forma completa de las salidas que puede ver la UI.
export type CausaDesconexion = "viento_insuficiente" | "viento_excesivo" | "proteccion_potencia_inversa";

export interface SalidaAerogenerador {
  vientoMs: number;
  potenciaActiva_kW: number;
  potenciaReactiva_kVAR: number;
  factorPotencia: number;
  rpmRotor: number;
  rpmGenerador: number;
  deslizamiento: number;
  cpInstantaneo: number;
  perdidas_kW: number;
  excedenteDisipadoStall_kW: number;
  estado: EstadoAerogenerador;
  causaDesconexion: CausaDesconexion | null;
  proteccionPotenciaInversa: boolean;
}

// ---------------------------------------------------------------------------
// Curva Cp(lambda) — stall pasivo (pitch fijo, beta=0)
// Fórmula empírica estándar (Heier), calibrada para que el pico sea cpMaximo.
// ---------------------------------------------------------------------------
export function cpForma(lam: number, beta = 0): number {
  if (lam <= 0.01) return 0;
  const c1 = 0.5176;
  const c2 = 116;
  const c3 = 0.4;
  const c4 = 5;
  const c5 = 21;
  const c6 = 0.0068;
  const lamI = 1 / (1 / lam - 0.035);
  if (lamI <= 0) return 0;
  const cpVal = c1 * (c2 / lamI - c3 * beta - c4) * Math.exp(-c5 / lamI) + c6 * lam;
  return Math.max(cpVal, 0);
}

function linspace(start: number, end: number, n: number): number[] {
  const step = (end - start) / (n - 1);
  return Array.from({ length: n }, (_, i) => start + step * i);
}

/**
 * Calibra la curva Cp(lambda) para el config dado: reescala el eje lambda para
 * que el pico de Cp caiga justo en el lambda del punto de diseño real (rpm
 * del rotor ~fija por el sincronismo, radio de pala, viento nominal).
 */
export function calibrarCp(config: AerogeneradorConfig): {
  cp: (lam: number) => number;
  lambdaOptimo: number;
} {
  const lamsCal = linspace(0.5, 15, 500);
  const cpsCal = lamsCal.map((l) => cpForma(l));
  const cpPicoBruto = Math.max(...cpsCal);
  const factorEscala = config.cpMaximo / cpPicoBruto;
  const lambdaOptimoGenerico = lamsCal[cpsCal.indexOf(cpPicoBruto)];

  const nSyncGenCal = (120 * F_RED_HZ) / config.numeroPolos;
  const nSyncRotorCal = nSyncGenCal / config.relacionCaja;
  const omegaRotorCal = (nSyncRotorCal * 2 * Math.PI) / 60;
  const lambdaDiseno = (omegaRotorCal * config.radioPala_m) / config.vientoNominal_ms;
  const escalaLambda = lambdaOptimoGenerico / lambdaDiseno;

  const cp = (lam: number) => cpForma(lam * escalaLambda) * factorEscala;

  return { cp, lambdaOptimo: lambdaDiseno };
}

// ---------------------------------------------------------------------------
// Cadena de cálculo
// ---------------------------------------------------------------------------
export function nSincronismoGenerador(config: AerogeneradorConfig): number {
  return (120 * F_RED_HZ) / config.numeroPolos;
}

export function nSincronismoRotor(config: AerogeneradorConfig): number {
  return nSincronismoGenerador(config) / config.relacionCaja;
}

function area(config: AerogeneradorConfig): number {
  return Math.PI * config.radioPala_m ** 2;
}

/** Velocidad angular del rotor eólico [rad/s] a partir del deslizamiento del
 * generador. s negativo = generando (rotor por encima de sincronismo). */
export function omegaRotorDesdeSlip(s: number, config: AerogeneradorConfig): number {
  const nGen = nSincronismoGenerador(config) * (1 - s);
  const nRotor = nGen / config.relacionCaja;
  return (nRotor * 2 * Math.PI) / 60;
}

/** Potencia mecánica capturada del viento, en el eje del rotor [W]. */
export function potenciaMecanicaW(
  v: number,
  s: number,
  config: AerogeneradorConfig,
  cp: (lam: number) => number,
): number {
  const omegaR = omegaRotorDesdeSlip(s, config);
  if (omegaR <= 0 || v <= 0) return 0;
  const lam = (omegaR * config.radioPala_m) / v;
  return 0.5 * config.densidadAire * area(config) * v ** 3 * cp(lam);
}

/** Modelo linealizado de la curva par(potencia)-deslizamiento cerca del punto
 * de operación nominal. s negativo -> potencia positiva (generando). s
 * positivo -> potencia negativa (consumiendo, modo motor). */
export function potenciaElectricaW(s: number, config: AerogeneradorConfig): number {
  const pNom = config.capacidadNominal_kW * 1000;
  const sNom = -config.deslizamientoNominal;
  return pNom * (s / sNom);
}

/** Encuentra el deslizamiento de equilibrio: potencia mecánica que entrega el
 * viento (afectada por eficiencia total) = potencia eléctrica que exige la
 * curva del generador a ese deslizamiento. Devuelve null si no hay viento
 * suficiente para sostener generación (equivalente al ValueError -> None de
 * la versión Python, que usaba scipy.optimize.brentq). */
export function resolverSlipEquilibrio(
  v: number,
  config: AerogeneradorConfig,
  cp: (lam: number) => number,
): number | null {
  const f = (s: number) =>
    potenciaMecanicaW(v, s, config, cp) * config.eficienciaTotal - potenciaElectricaW(s, config);

  const sMin = -0.05; // límite de búsqueda (más allá de esto, ya es zona de vuelco)
  const sMax = -1e-5;

  let fLo = f(sMin);
  const fHi = f(sMax);

  if (fLo === 0) return sMin;
  if (fHi === 0) return sMax;
  if ((fLo > 0 && fHi > 0) || (fLo < 0 && fHi < 0)) {
    // No hay cruce en ese rango -> no hay suficiente viento para generar
    return null;
  }

  let lo = sMin;
  let hi = sMax;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    const fMid = f(mid);
    if (fMid === 0) return mid;
    if ((fLo < 0 && fMid < 0) || (fLo > 0 && fMid > 0)) {
      lo = mid;
      fLo = fMid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

/**
 * Devuelve el objeto de salidas para una velocidad de viento dada. Es una
 * función pura e instantánea: no tiene memoria del tick anterior. La
 * transición con retardo modo_motor -> desconectado (simulando el disparo
 * del relé 32) es responsabilidad de la capa de simulación
 * (useSimulacionAerogenerador), no de esta función.
 *
 * Zonas de viento (de menor a mayor):
 * - v < vientoMinimoArranque_ms: el sistema ni intenta acoplar ->
 *   desconectado / viento_insuficiente.
 * - vientoMinimoArranque_ms <= v <= vientoCutOut_ms: se intenta resolver el
 *   equilibrio de deslizamiento. Con la curva Cp(λ) calibrada, esto falla
 *   (Cp≈0) hasta llegar cerca de vientoCutIn_ms -> modo_motor (deslizamiento
 *   habría sido positivo de mantenerse conectada). Por encima, converge ->
 *   generando.
 * - v > vientoCutOut_ms: desconectado / viento_excesivo.
 *
 * Nota sobre la saturación de potencia: la curva Cp(lambda) genérica que
 * usamos (fórmula de Heier) está pensada para turbinas con pitch activo y no
 * cae lo bastante empinada como para representar, por sí sola, un stall
 * pasivo realista con datos de perfil de pala reales — eso requeriría un
 * análisis BEM completo, fuera del alcance de este modelo educativo. Para que
 * el comportamiento sea físicamente razonable (la potencia se mantiene cerca
 * de la nominal más allá del viento nominal, en vez de seguir creciendo sin
 * límite), se agrega una saturación explícita a potenciaMaximaFactor ×
 * capacidadNominal_kW. El excedente se reporta en excedenteDisipadoStall_kW.
 */
export function calcularEstado(
  config: AerogeneradorConfig,
  v: number,
): SalidaAerogenerador {
  const { cp } = calibrarCp(config);
  const nSyncGen = nSincronismoGenerador(config);
  const potenciaMaximaKW = config.capacidadNominal_kW * config.potenciaMaximaFactor;

  const out: SalidaAerogenerador = {
    vientoMs: v,
    potenciaActiva_kW: 0,
    potenciaReactiva_kVAR: config.reactivaMagnetizacion_kVAR,
    factorPotencia: 0,
    rpmRotor: 0,
    rpmGenerador: nSyncGen,
    deslizamiento: 0,
    cpInstantaneo: 0,
    perdidas_kW: 0,
    excedenteDisipadoStall_kW: 0,
    estado: "desconectado",
    causaDesconexion: "viento_insuficiente",
    proteccionPotenciaInversa: false,
  };

  if (v < config.vientoMinimoArranque_ms) {
    return out; // ni intenta acoplar
  }

  if (v > config.vientoCutOut_ms) {
    out.causaDesconexion = "viento_excesivo";
    return out;
  }

  const s = resolverSlipEquilibrio(v, config, cp);

  if (s === null) {
    // No hay deslizamiento negativo de equilibrio: si se mantuviera
    // conectada, la máquina cruzaría a deslizamiento positivo (modo motor).
    out.estado = "modo_motor";
    out.causaDesconexion = null;
    out.proteccionPotenciaInversa = true;
    out.potenciaActiva_kW = -5.0; // valor simbólico de consumo
    return out;
  }

  const omegaR = omegaRotorDesdeSlip(s, config);
  const lam = (omegaR * config.radioPala_m) / v;
  const pMec = potenciaMecanicaW(v, s, config, cp);
  let pElec = potenciaElectricaW(s, config) / 1000; // kW
  let perdidas = pMec / 1000 - pElec;
  let excedenteDisipado = 0;

  if (pElec > potenciaMaximaKW) {
    excedenteDisipado = pElec - potenciaMaximaKW;
    pElec = potenciaMaximaKW;
    perdidas = pMec / 1000 - pElec - excedenteDisipado;
  }

  const pReact = config.reactivaMagnetizacion_kVAR;
  const fp = pElec > 0 ? pElec / Math.sqrt(pElec ** 2 + pReact ** 2) : 0;

  out.potenciaActiva_kW = pElec;
  out.potenciaReactiva_kVAR = pReact;
  out.factorPotencia = fp;
  out.rpmRotor = (omegaR * 60) / (2 * Math.PI);
  out.rpmGenerador = nSyncGen * (1 - s);
  out.deslizamiento = s;
  out.cpInstantaneo = cp(lam);
  out.perdidas_kW = perdidas;
  out.excedenteDisipadoStall_kW = excedenteDisipado;
  out.estado = "generando";
  out.causaDesconexion = null;
  out.proteccionPotenciaInversa = false;

  return out;
}
