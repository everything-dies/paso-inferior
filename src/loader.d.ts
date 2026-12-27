export interface PasoInferiorLoaderOptions {
  macroSource?: string
  runtimeSource?: string
}

declare function pasoInferiorLoader(
  this: {
    async(): (err: Error | null, content?: string, sourceMap?: unknown) => void
    getOptions?: () => PasoInferiorLoaderOptions
    resourcePath?: string
  },
  source: string,
  inputMap?: unknown,
): void

export default pasoInferiorLoader
