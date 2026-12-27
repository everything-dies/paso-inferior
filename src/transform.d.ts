export interface ExternalFormConfig {
  /**
   * Local identifier name of an injected form handle in scope (e.g. `"signIn"`).
   */
  formId?: string
  /**
   * JavaScript expression evaluating to the RHF v8 `UseFormReturn` /
   * `createFormControl` object at runtime (e.g. `"signIn"` or `"signIn.control"`).
   */
  controlExpr: string
  /**
   * Optional local identifier for a destructured `fields` container.
   */
  fieldsRootId?: string
  /**
   * Optional map of destructured local identifiers to dot-path field names
   * (e.g. `{ usernameField: "username", street: "address.street" }`).
   */
  fieldAliases?: Record<string, string>
  /**
   * Optional local identifier for a destructured `state` container.
   */
  stateId?: string
  /**
   * Optional map of destructured local identifiers to `FormState` keys.
   */
  stateAliases?: Record<string, string>
  /**
   * Which native JSX attribute on `<input>`, `<select>`, `<textarea>` is lowered
   * by paso-inferior. Defaults to `'both'` (`bind` and `field`). Set to `'bind'`
   * when a host framework owns `field={...}` with custom runtime semantics.
   */
  nativeAttr?: 'bind' | 'both'
  /**
   * Keep runtime references to `formId` and `fieldAliases` valid outside macro
   * positions (e.g. passing them to `<FieldError>` or reading `.control`/`.submit`).
   * Defaults to `true` for external forms.
   */
  preserveRuntimeRefs?: boolean
  /**
   * Reject macro usages that would hoist React hooks (`useWatch`, `useFormState`,
   * `useFieldArray`) instead of pure JSX RHF v8 components (`<Watch>`, `<FormState>`,
   * `<Controller>`, `<ErrorMessage>`). Ideal for hookless render layers.
   * Defaults to `false`.
   */
  noHooks?: boolean
}

export interface TransformOptions {
  filename?: string
  macroSource?: string
  /**
   * Module specifier used for emitted RHF v8 primitive imports (`Watch`,
   * `FormState`, `Controller`, `ErrorMessage`, etc.). Defaults to `'react-hook-form'`.
   */
  runtimeSource?: string
  /**
   * Form handles injected into a component by a host framework (instead of
   * created via local `useForm(...)` calls).
   */
  externalForms?: ExternalFormConfig[]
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
