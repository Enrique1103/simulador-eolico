import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages sirve este proyecto en https://<usuario>.github.io/simulador-eolico/,
  // no en la raíz del dominio: todos los assets tienen que resolver bajo ese subpath.
  base: "/simulador-eolico/",
  plugins: [react()],
  test: {
    // El pool "forks" (default de Vitest) falla al spawnear el worker en
    // esta ruta de Windows con tildes ("Ingeniería"); threads no tiene ese
    // problema.
    pool: "threads",
  },
})
