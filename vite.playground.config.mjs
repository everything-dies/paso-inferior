import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pasoInferior } from './src/vite.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))

export default {
  base: './',
  root: path.join(here, 'playground'),
  plugins: [pasoInferior()],
  resolve: {
    alias: {
      '@everything-dies/paso-inferior': path.join(here, 'src/index.mjs'),
    },
  },
  build: {
    outDir: path.join(here, 'tmp/playground-dist'),
    emptyOutDir: true,
    sourcemap: true,
  },
}
