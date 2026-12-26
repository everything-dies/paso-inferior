export interface PasoInferiorViteOptions {
  macroSource?: string
}

export declare function pasoInferior(options?: PasoInferiorViteOptions): {
  name: string
  enforce: 'pre'
  transform(code: string, id: string): { code: string; map: unknown } | null
}

export default pasoInferior
