import { Canvas } from "@react-three/fiber";
import { OrbitControls, Sky } from "@react-three/drei";
import type { AerogeneradorConfig } from "../physics/aerogenerador80s.config";
import type { SalidaSimulada } from "../hooks/useSimulacionAerogenerador";
import Aerogenerador3D from "./Aerogenerador3D";

interface Props {
  config: AerogeneradorConfig;
  salida: SalidaSimulada;
}

export default function Scene({ config, salida }: Props) {
  const R = config.radioPala_m;
  const camDist = R * 3.2;

  return (
    <Canvas
      shadows
      camera={{ position: [camDist * 0.75, R * 1.4, camDist], fov: 42, near: 0.5, far: R * 40 }}
    >
      {/* Cielo despejado con scattering atmosférico — pradera de alto
          contraste, en vez del fondo plano original. */}
      <Sky distance={450000} sunPosition={[2, 9, 4]} turbidity={3} rayleigh={2.5} mieCoefficient={0.006} mieDirectionalG={0.7} />
      <fogExp2 attach="fog" args={["#dfe9ef", 1 / (30 * R)]} />

      {/* Luz neutra a propósito, sin importar el fondo elegido: así el
          material de la turbina no se tiñe con la paleta de la escena y
          se recorta con contraste consistente en cualquier preset. */}
      <hemisphereLight args={["#dfe7ee", "#4a4636", 0.55]} />
      <directionalLight
        position={[R * 2.5, R * 3.5, R * 1.5]}
        intensity={1.6}
        color="#fdfbf6"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-R * 3}
        shadow-camera-right={R * 3}
        shadow-camera-top={R * 3}
        shadow-camera-bottom={-R * 3}
        shadow-camera-far={R * 10}
      />
      {/* Luz de relleno fija desde el lado opuesto: mantiene la turbina
          legible aunque la cámara orbite hacia su cara en sombra. */}
      <directionalLight position={[-R * 2, R * 2.2, -R * 1]} intensity={0.35} color="#eef3f8" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[R * 40, R * 40]} />
        <meshStandardMaterial color="#5f8f4a" roughness={1} />
      </mesh>

      <Aerogenerador3D config={config} salida={salida} />

      <OrbitControls
        target={[0, R * 1.1, 0]}
        minDistance={R * 0.8}
        maxDistance={R * 10}
        maxPolarAngle={Math.PI * 0.49}
      />
    </Canvas>
  );
}
