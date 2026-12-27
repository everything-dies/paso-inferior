export interface PasoInferiorNextOptions {
  macroSource?: string
  runtimeSource?: string
}

export declare function withPasoInferior<TConfig extends Record<string, any> = Record<string, any>>(
  nextConfig?: TConfig,
  options?: PasoInferiorNextOptions,
): TConfig

export default withPasoInferior
