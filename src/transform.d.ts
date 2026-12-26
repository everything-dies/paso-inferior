export interface TransformOptions {
  filename?: string
  macroSource?: string
}

export interface TransformResult {
  code: string
  map?: {
    version: number
    sources: string[]
    names: string[]
    mappings: string
    sourcesContent?: string[]
  } | null
  changed: boolean
  hasFieldHandleTypeRewrite?: boolean
  fileHash?: string
}

export declare class MacroTransformError extends SyntaxError {
  readonly code: string
  readonly filename: string
  readonly loc: {
    start: { line: number; column: number }
    end: { line: number; column: number }
  } | null
}

export declare function transformSource(
  code: string,
  options?: TransformOptions,
): TransformResult
