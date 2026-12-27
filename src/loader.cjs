'use strict'

const SUPPORTED_EXT_RE = /\.[cm]?[jt]sx?$/
let transformPromise = null

function loadTransform() {
  if (!transformPromise) {
    transformPromise = import('./transform.mjs')
  }
  return transformPromise
}

/**
 * Webpack 5 / Next.js Turbopack loader for `@everything-dies/paso-inferior`.
 * Lowers macro syntax to pure React Hook Form v8 before JSX / React Compiler runs.
 */
module.exports = function pasoInferiorLoader(source, inputMap) {
  const callback = this.async()
  const options = typeof this.getOptions === 'function' ? this.getOptions() : {}
  const macroSource = options?.macroSource || '@everything-dies/paso-inferior'
  const runtimeSource = options?.runtimeSource || 'react-hook-form'
  const filename = this.resourcePath || 'unknown.tsx'

  if (!SUPPORTED_EXT_RE.test(filename) || !source.includes(macroSource)) {
    return callback(null, source, inputMap)
  }

  loadTransform()
    .then(({ transformSource }) => {
      const result = transformSource(source, { filename, macroSource, runtimeSource })
      if (!result.changed) {
        return callback(null, source, inputMap)
      }
      callback(null, result.code, result.map ?? inputMap)
    })
    .catch((err) => callback(err))
}
