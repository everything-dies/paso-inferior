import { fileURLToPath } from 'node:url'

const LOADER_PATH = import.meta.url.startsWith('file:')
  ? fileURLToPath(new URL('./loader.cjs', import.meta.url))
  : '@everything-dies/paso-inferior/loader'
const TURBOPACK_EXTENSIONS = ['*.tsx', '*.ts', '*.jsx', '*.js']

/**
 * Next.js config wrapper for `@everything-dies/paso-inferior`.
 * Wires the pre-JSX loader into both Turbopack (`turbopack.rules`) and Webpack (`webpack`).
 */
export function withPasoInferior(nextConfig = {}, pluginOptions = {}) {
  const loaderEntry = {
    loader: LOADER_PATH,
    options: {
      ...(pluginOptions.macroSource ? { macroSource: pluginOptions.macroSource } : {}),
      ...(pluginOptions.runtimeSource ? { runtimeSource: pluginOptions.runtimeSource } : {}),
    },
  }

  const existingTurbopack = nextConfig.turbopack ?? {}
  const existingTurboRules = existingTurbopack.rules ?? {}
  const mergedTurboRules = { ...existingTurboRules }

  for (const glob of TURBOPACK_EXTENSIONS) {
    const prev = mergedTurboRules[glob]
    if (prev && Array.isArray(prev.loaders)) {
      mergedTurboRules[glob] = {
        ...prev,
        loaders: [...prev.loaders, loaderEntry],
      }
    } else {
      mergedTurboRules[glob] = {
        loaders: [loaderEntry],
      }
    }
  }

  const userWebpack = nextConfig.webpack

  return {
    ...nextConfig,
    turbopack: {
      ...existingTurbopack,
      rules: mergedTurboRules,
    },
    webpack(config, context) {
      config.module = config.module ?? {}
      config.module.rules = config.module.rules ?? []
      config.module.rules.unshift({
        test: /\.[cm]?[jt]sx?$/,
        exclude: /node_modules/,
        enforce: 'pre',
        use: [loaderEntry],
      })
      return typeof userWebpack === 'function' ? userWebpack(config, context) : config
    },
  }
}

export default withPasoInferior
