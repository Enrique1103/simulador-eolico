import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import type { AerogeneradorConfig } from "../physics/aerogenerador80s.config";
import type { SalidaSimulada } from "../hooks/useSimulacionAerogenerador";
import { buildBladeGeometry } from "./bladeGeometry";

interface Props {
  config: AerogeneradorConfig;
  salida: SalidaSimulada;
}

// Gris metálico neutro / blanco roto — deliberadamente frío, para que la
// turbina se recorte contra cualquier fondo de escena (desierto, atardecer,
// pradera) en vez de camuflarse cuando el fondo se calienta.
const MATERIAL_COLOR_NORMAL = new THREE.Color("#dde1e4");
const MATERIAL_COLOR_ALERTA = new THREE.Color("#7a2020");

export default function Aerogenerador3D({ config, salida }: Props) {
  const hubGroupRef = useRef<THREE.Group>(null);
  const nacelleMaterialRef = useRef<THREE.MeshStandardMaterial>(null);
  const alertLightRef = useRef<THREE.Mesh>(null);

  const R = config.radioPala_m;
  const towerHeight = R * 2.1;
  const towerRadiusBase = R * 0.065;
  const towerRadiusTop = R * 0.035;
  const nacelleLength = R * 0.42;
  const nacelleWidth = R * 0.16;
  const nacelleHeight = R * 0.16;
  const hubRadius = R * 0.07;
  const rootOffset = R * 0.09;

  const bladeGeometry = useMemo(
    () =>
      buildBladeGeometry({
        length: R - rootOffset,
        rootChord: R * 0.095,
        tipChord: R * 0.02,
        thicknessRatio: 0.18,
        twistDeg: 12,
        rootOffset,
      }),
    [R, rootOffset],
  );

  // Se mantiene la alerta visual tanto mientras el relé 32 está temporizando
  // el disparo (modo_motor) como ya disparado, para que quede claro que la
  // desconexión no fue una parada normal.
  const enFallaOTripeada =
    salida.estado === "modo_motor" || salida.causaDesconexion === "proteccion_potencia_inversa";
  const targetColor = enFallaOTripeada ? MATERIAL_COLOR_ALERTA : MATERIAL_COLOR_NORMAL;

  useFrame((state, delta) => {
    // Velocidad de rotación visual proporcional a rpmRotor (no rpmGenerador).
    const omega = (salida.rpmRotor * 2 * Math.PI) / 60; // rad/s
    if (hubGroupRef.current) {
      hubGroupRef.current.rotation.x += omega * delta;
    }
    if (nacelleMaterialRef.current) {
      nacelleMaterialRef.current.color.lerp(targetColor, 0.08);
    }
    if (alertLightRef.current) {
      const visible = enFallaOTripeada;
      alertLightRef.current.visible = visible;
      if (visible) {
        const pulse = 0.6 + 0.4 * Math.sin(state.clock.elapsedTime * 6);
        alertLightRef.current.scale.setScalar(pulse);
      }
    }
  });

  const nacelleY = towerHeight;
  const hubX = nacelleLength / 2 + hubRadius * 0.6;

  return (
    <group>
      {/* Torre cónica */}
      <mesh position={[0, towerHeight / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[towerRadiusTop, towerRadiusBase, towerHeight, 24]} />
        <meshStandardMaterial color="#dcdfe2" roughness={0.55} metalness={0.4} />
      </mesh>

      {/* Góndola + buje + palas */}
      <group position={[0, nacelleY, 0]}>
        <RoundedBox
          args={[nacelleLength, nacelleHeight, nacelleWidth]}
          radius={nacelleHeight * 0.28}
          smoothness={4}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial ref={nacelleMaterialRef} color={MATERIAL_COLOR_NORMAL} roughness={0.5} metalness={0.45} />
        </RoundedBox>

        {/* indicador de alerta flotante (modo motor) */}
        <mesh ref={alertLightRef} position={[0, nacelleHeight * 1.4, 0]} visible={false}>
          <sphereGeometry args={[hubRadius * 0.4, 12, 12]} />
          <meshStandardMaterial color="#ff3b30" emissive="#ff3b30" emissiveIntensity={1.6} />
        </mesh>

        {/* buje: gira sobre el eje horizontal (X local, apunta al viento) */}
        <group ref={hubGroupRef} position={[hubX, 0, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[hubRadius, 16, 16]} />
            <meshStandardMaterial color="#c5c9cc" roughness={0.5} metalness={0.5} />
          </mesh>

          {[0, 1, 2].map((i) => (
            <group key={i} rotation={[(i * 2 * Math.PI) / 3, 0, 0]}>
              <mesh geometry={bladeGeometry} castShadow receiveShadow rotation={[Math.PI / 2, 0, 0]}>
                <meshStandardMaterial color="#eef1f3" roughness={0.65} metalness={0.25} side={THREE.DoubleSide} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}
