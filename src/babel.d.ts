export interface PasoInferiorBabelOptions {
  macroSource?: string
}

export declare function pasoInferiorBabel(
  options?: PasoInferiorBabelOptions,
): (api: { parse: (code: string, opts?: Record<string, unknown>) => unknown }) => {
  name: string
  visitor: Record<string, unknown>
}

export default pasoInferiorBabel
