import { useState } from "react";
import "./App.css";
import { CONFIG_DEFAULT, type AerogeneradorConfig } from "./physics/aerogenerador80s.config";
import { useSimulacionAerogenerador } from "./hooks/useSimulacionAerogenerador";
import Scene from "./components/Scene";
import WindSlider from "./components/WindSlider";
import OutputPanel from "./components/OutputPanel";
import SpecSheet from "./components/SpecSheet";

export default function App() {
  const [viento, setViento] = useState(11);
  const [config, setConfig] = useState<AerogeneradorConfig>(CONFIG_DEFAULT);

  // calcularEstado (el motor de física) es puro e instantáneo. La única
  // lógica con tiempo/memoria de toda la app —el retardo del relé 32 entre
  // modo_motor y la desconexión efectiva— vive en este hook, no en el motor.
  const salida = useSimulacionAerogenerador(config, viento);

  return (
    <div className="app-layout">
      <header className="app-header">
        <h1>Aerogenerador clásico (años 80-90)</h1>
        <p>Generador asíncrono, jaula de ardilla, conexión directa a la red — stall pasivo</p>
      </header>

      <main className="app-main">
        <div className="scene-wrapper">
          <Scene config={config} salida={salida} />
        </div>

        <aside className="side-panel">
          <WindSlider viento={viento} onChange={setViento} />
          <OutputPanel salida={salida} />
          <SpecSheet config={config} onChange={setConfig} />
        </aside>
      </main>
    </div>
  );
}
