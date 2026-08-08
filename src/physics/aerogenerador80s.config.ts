// Config del aerogenerador clásico (asíncrono, jaula de ardilla, conexión directa a
// red). Ficha técnica editable — el motor de física nunca hardcodea estos valores.
export interface AerogeneradorConfig {
  capacidadNominal_kW: number;
  numeroPolos: number;
  relacionCaja: number;
  deslizamientoNominal: number;
  radioPala_m: number;
  cpMaximo: number;
  vientoMinimoArranque_ms: number;
  vientoCutIn_ms: number;
  vientoNominal_ms: number;
  vientoCutOut_ms: number;
  densidadAire: number;
  // Los tres campos siguientes no figuran en el prompt original de la app, pero
  // sí son parte del motor de física validado en motor_fisica_80s.py y son
  // necesarios para reproducir sus resultados exactos.
  eficienciaTotal: number; // pérdidas mecánicas + eléctricas combinadas, simplificado
  reactivaMagnetizacion_kVAR: number; // aprox. constante, ver nota en el motor
  potenciaMaximaFactor: number; // techo de potencia = capacidadNominal_kW * este factor
}

export const F_RED_HZ = 50; // frecuencia de red, fija

export const CONFIG_DEFAULT: AerogeneradorConfig = {
  capacidadNominal_kW: 600,
  numeroPolos: 4,
  relacionCaja: 50,
  deslizamientoNominal: 0.015,
  radioPala_m: 20,
  cpMaximo: 0.4,
  // Viento mínimo para que el sistema siquiera intente conectar (el
  // anemómetro/controlador arranca la secuencia de acople). Por debajo de
  // esto ni se calcula el equilibrio de deslizamiento: "viento insuficiente".
  vientoMinimoArranque_ms: 3,
  // Umbral de referencia de fábrica (ficha técnica) por encima del cual la
  // máquina genera de forma sostenida. Ya NO es un corte duro en el código:
  // entre vientoMinimoArranque_ms y este valor, el motor de física intenta
  // resolver el equilibrio de deslizamiento y, con la curva Cp(λ) calibrada,
  // no encuentra uno negativo (Cp≈0 a ese λ) -> "modo_motor". El valor 8 es
  // justamente donde ese cálculo empieza a converger, y coincide con el
  // ajuste que ya estaba documentado en motor_fisica_80s.py (ahí ese script
  // subió el cut-in de 4 a 8 por el mismo motivo).
  vientoCutIn_ms: 8,
  vientoNominal_ms: 13,
  vientoCutOut_ms: 25,
  densidadAire: 1.225,
  eficienciaTotal: 0.93,
  reactivaMagnetizacion_kVAR: 0.25 * 600,
  potenciaMaximaFactor: 1.08,
};
