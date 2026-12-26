import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pasoInferior } from './src/vite.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))

export default {
  plugins: [pasoInferior()],
  resolve: {
    alias: {
      '@everything-dies/paso-inferior': path.join(here, 'src/index.mjs'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['tests/**/*.test.{ts,tsx,mjs}'],
  },
}
