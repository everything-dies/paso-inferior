import { transformSource } from './transform.mjs'

const SUPPORTED_EXT_RE = /\.[cm]?[jt]sx?$/

/**
 * Vite / Rollup plugin for zero-runtime React Hook Form v8 macros.
 * Runs with `enforce: 'pre'` so it executes BEFORE JSX compilation and React Compiler.
 */
export function pasoInferior({ macroSource = '@everything-dies/paso-inferior' } = {}) {
  return {
    name: '@everything-dies/paso-inferior',
    enforce: 'pre',
    transform(code, id) {
      if (id.includes('?raw') || id.includes('?url')) return null
      const cleanId = id.split('?')[0]
      if (!SUPPORTED_EXT_RE.test(cleanId)) return null
      if (!code.includes(macroSource)) return null

      const result = transformSource(code, { filename: cleanId, macroSource })
      if (!result.changed) return null

      return {
        code: result.code,
        map: result.map,
      }
    },
  }
}

export default pasoInferior
