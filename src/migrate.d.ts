export interface MigrateOptions {
  filename?: string
  macroSource?: string
  /**
   * When true (default), runs `transformSource` on the migrated output to guarantee
   * zero compile errors before returning.
   */
  verify?: boolean
}

export interface MigrateStats {
  registers: number
  controllers: number
  errorMessages: number
  forms: number
  resolvers: number
}

export interface MigrateResult {
  code: string
  changed: boolean
  stats: MigrateStats
}

export declare function migrateSource(
  code: string,
  options?: MigrateOptions,
): MigrateResult
