import { transformSource } from './transform.mjs'

/**
 * Standalone Babel-compatible wrapper for non-Vite toolchains (Webpack, Jest, Expo).
 * Re-parses and replaces the program body using the shared zero-runtime AST transform.
 */
export function pasoInferiorBabel({ macroSource = '@everything-dies/paso-inferior' } = {}) {
  return function rhfV8MacroBabelPlugin({ parse }) {
    return {
      name: '@everything-dies/paso-inferior',
      visitor: {
        Program(programPath, state) {
          const code = state.file?.code
          const filename = state.filename ?? 'unknown.tsx'
          if (!code || !code.includes(macroSource)) return
          const result = transformSource(code, { filename, macroSource })
          if (!result.changed) return
          const nextAst = parse(result.code, {
            sourceType: 'module',
            plugins: ['typescript', 'jsx'],
          })
          programPath.node.body = nextAst.program.body
          programPath.stop()
        },
      },
    }
  }
}

export default pasoInferiorBabel
