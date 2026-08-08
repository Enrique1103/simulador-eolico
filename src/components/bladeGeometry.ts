import * as THREE from "three";

// Espesor de un perfil tipo NACA00xx simétrico (sólo se usa la envolvente de
// espesor, no la física aerodinámica) — da un perfil "gota alargada": borde
// de ataque redondeado, borde de fuga afilado. x en [0,1] a lo largo de la
// cuerda, thicknessRatio ~0.12-0.20.
function espesorPerfil(x: number, thicknessRatio: number): number {
  const xc = Math.max(x, 0);
  return (
    5 *
    thicknessRatio *
    (0.2969 * Math.sqrt(xc) -
      0.126 * xc -
      0.3516 * xc ** 2 +
      0.2843 * xc ** 3 -
      0.1015 * xc ** 4)
  );
}

export interface BladeParams {
  length: number; // envergadura de la pala, m
  rootChord: number; // cuerda en la raíz, m
  tipChord: number; // cuerda en la punta, m
  thicknessRatio: number; // espesor relativo a la cuerda
  twistDeg: number; // torsión total raíz -> punta, grados
  rootOffset: number; // separación entre el eje del buje y la raíz de la pala, m
  segments?: number; // secciones a lo largo de la envergadura
  profilePoints?: number; // puntos por semiperfil
}

/** Pala lofteada: perfiles tipo gota alargada, tapering + torsión leve entre
 * raíz y punta. Envergadura a lo largo del eje Y local; el eje de giro del
 * buje se asume alineado con X. */
export function buildBladeGeometry(params: BladeParams): THREE.BufferGeometry {
  const {
    length,
    rootChord,
    tipChord,
    thicknessRatio,
    twistDeg,
    rootOffset,
    segments = 14,
    profilePoints = 10,
  } = params;

  const chordXs: number[] = [];
  for (let i = 0; i <= profilePoints; i++) {
    const t = i / profilePoints;
    chordXs.push(1 - Math.cos((t * Math.PI) / 2)); // denso cerca del borde de ataque
  }

  const pitchAxis = 0.35; // eje de calaje al 35% de la cuerda desde el borde de ataque
  const rings: THREE.Vector3[][] = [];

  for (let s = 0; s <= segments; s++) {
    const tSpan = s / segments; // 0 raíz, 1 punta
    const chord = THREE.MathUtils.lerp(rootChord, tipChord, tSpan);
    const twist = THREE.MathUtils.degToRad(twistDeg) * tSpan;
    const y = rootOffset + tSpan * length;

    const ring: THREE.Vector3[] = [];
    for (const x of chordXs) {
      const half = espesorPerfil(x, thicknessRatio) * chord;
      ring.push(new THREE.Vector3((x - pitchAxis) * chord, y, half));
    }
    for (let i = chordXs.length - 2; i >= 1; i--) {
      const x = chordXs[i];
      const half = espesorPerfil(x, thicknessRatio) * chord;
      ring.push(new THREE.Vector3((x - pitchAxis) * chord, y, -half));
    }

    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);
    for (const p of ring) {
      const x = p.x;
      const z = p.z;
      p.x = x * cosT - z * sinT;
      p.z = x * sinT + z * cosT;
    }
    rings.push(ring);
  }

  const ringSize = rings[0].length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (const ring of rings) {
    for (const p of ring) positions.push(p.x, p.y, p.z);
  }

  for (let s = 0; s < segments; s++) {
    for (let i = 0; i < ringSize; i++) {
      const a = s * ringSize + i;
      const b = s * ringSize + ((i + 1) % ringSize);
      const c = (s + 1) * ringSize + i;
      const d = (s + 1) * ringSize + ((i + 1) % ringSize);
      indices.push(a, c, b, b, c, d);
    }
  }

  const avgRing = (ring: THREE.Vector3[]) =>
    ring.reduce((acc, p) => acc.add(p), new THREE.Vector3()).multiplyScalar(1 / ring.length);

  const rootCenterIndex = positions.length / 3;
  const rootCenter = avgRing(rings[0]);
  positions.push(rootCenter.x, rootCenter.y, rootCenter.z);
  for (let i = 0; i < ringSize; i++) {
    indices.push(rootCenterIndex, (i + 1) % ringSize, i);
  }

  const tipRingStart = segments * ringSize;
  const tipCenterIndex = positions.length / 3;
  const tipCenter = avgRing(rings[rings.length - 1]);
  positions.push(tipCenter.x, tipCenter.y, tipCenter.z);
  for (let i = 0; i < ringSize; i++) {
    indices.push(tipCenterIndex, tipRingStart + i, tipRingStart + ((i + 1) % ringSize));
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
