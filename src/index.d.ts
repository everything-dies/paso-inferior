import type React from 'react'
import type {
  Control,
  ControllerFieldState,
  ControllerProps as RhFControllerProps,
  ControllerRenderProps,
  ErrorMessageProps as RhFErrorMessageProps,
  ErrorOption,
  FieldArrayMethodProps,
  FieldPath,
  FieldValues,
  FormProps as RhFFormProps,
  FormProviderProps as RhFFormProviderProps,
  FormState,
  Message,
  MultipleFieldErrors,
  ResetFieldConfig,
  SetFocusOptions,
  SetValueConfig,
  SubmitErrorHandler,
  SubmitHandler,
  TriggerConfig,
  UseControllerProps,
  UseControllerReturn,
  UseFormProps,
  UseFormReturn,
  UseFormStateReturn,
} from 'react-hook-form'

export * from 'react-hook-form'

export interface StandardSchemaV1<Input = unknown, Output = Input> {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    readonly validate: (value: unknown) => unknown
    readonly types?:
      | {
          readonly input: Input
          readonly output: Output
        }
      | undefined
  }
}

declare const FieldBrand: unique symbol
declare const FormBrand: unique symbol

export type FormHandle = {
  readonly [FormBrand]: any
}

type IsLeaf<T> = [T] extends [never]
  ? true
  : unknown extends T
    ? true
    : NonNullable<T> extends
          | string
          | number
          | boolean
          | bigint
          | symbol
          | Date
          | File
          | FileList
          | RegExp
          | ((...args: any[]) => any)
      ? true
      : false

/**
 * Allows rendering any controlled component directly via `<f.priority as={PriorityPicker} />`
 * or `<f.checkIn as={DatePicker} valueProp="selected" label="Check-in" />`.
 * Compiles 1:1 into RHF v8 `<Controller>`.
 */
type FieldAsComponent<T> = {
  <TProps extends Record<string, any>>(
    props: {
      as: React.ComponentType<TProps>
      valueProp?: never
      shouldUnregister?: boolean
      disabled?: boolean
      defaultValue?: T
    } & Omit<TProps, 'value' | 'onChange' | 'onBlur' | 'name' | 'ref'>,
  ): React.ReactElement
  <TProps extends Record<string, any>, TValueProp extends keyof TProps & string>(
    props: {
      as: React.ComponentType<TProps>
      valueProp: TValueProp
      shouldUnregister?: boolean
      disabled?: boolean
      defaultValue?: T
    } & Omit<TProps, TValueProp | 'onChange' | 'onBlur' | 'name' | 'ref'>,
  ): React.ReactElement
}

export type FieldRef<T> = FieldAsComponent<T> & {
  readonly [FieldBrand]: T
  readonly value: T
  readonly error: string | undefined
}

export type ArrayRowHandle<Item> = IsLeaf<Item> extends true
  ? FieldRef<Item> & {
      readonly key: string
      readonly field: FieldHandle<Item>
      readonly remove: () => void
    }
  : {
      readonly key: string
      readonly fields: FieldHandles<NonNullable<Item>>
      readonly remove: () => void
    } & Omit<FieldHandles<NonNullable<Item>>, 'key' | 'fields' | 'remove'>

export type ArrayFieldHandle<Item> = FieldRef<Item[]> & {
  map<R>(fn: (row: ArrayRowHandle<Item>, index: number) => R): R[]
  append(value: Item | Item[], options?: FieldArrayMethodProps): void
  prepend(value: Item | Item[], options?: FieldArrayMethodProps): void
  insert(index: number, value: Item | Item[], options?: FieldArrayMethodProps): void
  remove(index?: number | number[]): void
  swap(indexA: number, indexB: number): void
  move(indexA: number, indexB: number): void
  update(index: number, value: Item): void
  replace(value: Item | Item[]): void
}

export type ObjectFieldHandle<T extends Record<string, any>> = FieldAsComponent<T> & {
  readonly [FieldBrand]: T
} & ('value' extends keyof T ? unknown : { readonly value: T }) &
  ('error' extends keyof T ? unknown : { readonly error: string | undefined }) &
  FieldHandles<T>

export type FieldHandle<T> = IsLeaf<T> extends true
  ? FieldRef<T>
  : NonNullable<T> extends ReadonlyArray<infer Item>
    ? ArrayFieldHandle<Item>
    : NonNullable<T> extends Record<string, any>
      ? ObjectFieldHandle<NonNullable<T>>
      : FieldRef<T>

export type FieldHandles<T extends Record<string, any>> = {
  readonly [K in keyof T]-?: FieldHandle<T[K]>
}

type MacroMethods<TFieldValues extends FieldValues> = {
  setError: UseFormReturn<TFieldValues>['setError'] &
    ((field: FieldHandle<any>, error: ErrorOption, options?: { shouldFocus?: boolean }) => void)
  clearErrors: UseFormReturn<TFieldValues>['clearErrors'] &
    ((field?: FieldHandle<any> | FieldHandle<any>[]) => void)
  setValue: UseFormReturn<TFieldValues>['setValue'] &
    (<T>(field: FieldHandle<T>, value: T, options?: SetValueConfig) => void)
  getValues: UseFormReturn<TFieldValues>['getValues'] & (<T>(field: FieldHandle<T>) => T)
  trigger: UseFormReturn<TFieldValues>['trigger'] &
    ((field?: FieldHandle<any> | FieldHandle<any>[], options?: TriggerConfig) => Promise<boolean>)
  setFocus: UseFormReturn<TFieldValues>['setFocus'] &
    ((field: FieldHandle<any>, options?: SetFocusOptions) => void)
  resetField: UseFormReturn<TFieldValues>['resetField'] &
    (<T>(
      field: FieldHandle<T>,
      options?: Omit<ResetFieldConfig<TFieldValues, any>, 'defaultValue'> & { defaultValue?: T },
    ) => void)
  getFieldState: UseFormReturn<TFieldValues>['getFieldState'] &
    ((
      field: FieldHandle<any>,
      formState?: FormState<TFieldValues>,
    ) => ReturnType<UseFormReturn<TFieldValues>['getFieldState']>)
}

export type FormStateShortcuts<TFieldValues extends FieldValues> = Pick<
  FormState<TFieldValues>,
  | 'isDirty'
  | 'isLoading'
  | 'isSubmitted'
  | 'isSubmitSuccessful'
  | 'isSubmitting'
  | 'isValidating'
  | 'isValid'
  | 'disabled'
  | 'submitCount'
  | 'isReady'
>

/**
 * Extensible registry of types accepted by the JSX `field` attribute on native
 * form elements (`<input>`, `<select>`, `<textarea>`). Host frameworks can
 * merge their own native field descriptor type here without colliding with
 * `react`'s `InputHTMLAttributes` declarations (TS2717).
 */
export interface PasoFieldAttributeTypes {
  paso: FieldHandle<any>
}

export type PasoNativeFieldAttribute =
  PasoFieldAttributeTypes[keyof PasoFieldAttributeTypes]

type ReservedFormKeys<TFieldValues extends FieldValues> =
  | keyof UseFormReturn<TFieldValues>
  | keyof FormStateShortcuts<TFieldValues>
  | 'fields'
  | 'submit'
  | 'state'

export type MacroFormReturn<
  TFieldValues extends FieldValues,
  TContext = unknown,
  TTransformedValues = TFieldValues,
> = Omit<UseFormReturn<TFieldValues, TContext, TTransformedValues>, keyof MacroMethods<TFieldValues>> &
  MacroMethods<TFieldValues> &
  FormStateShortcuts<TFieldValues> & {
    readonly [FormBrand]: TFieldValues
    readonly fields: FieldHandles<TFieldValues>
    readonly submit: (event?: React.BaseSyntheticEvent) => Promise<void>
    readonly state: FormState<TFieldValues>
  } & Omit<FieldHandles<TFieldValues>, ReservedFormKeys<TFieldValues>>

export declare function useForm<
  TInput extends FieldValues,
  TOutput = TInput,
  TContext = unknown,
>(
  schema: StandardSchemaV1<TInput, TOutput>,
  props?: Omit<UseFormProps<NoInfer<TInput>, TContext, NoInfer<TOutput>>, 'resolver'> & {
    onSubmit?: SubmitHandler<NoInfer<TOutput>, void | Promise<void>>
    onInvalid?: SubmitErrorHandler<NoInfer<TInput>>
  },
): MacroFormReturn<TInput, TContext, TOutput>

export declare function useForm<
  TInput extends FieldValues,
  TOutput = TInput,
  TContext = unknown,
>(
  props: Omit<UseFormProps<NoInfer<TInput>, TContext, NoInfer<TOutput>>, 'resolver'> & {
    schema: StandardSchemaV1<TInput, TOutput>
    onSubmit?: SubmitHandler<NoInfer<TOutput>, void | Promise<void>>
    onInvalid?: SubmitErrorHandler<NoInfer<TInput>>
  },
): MacroFormReturn<TInput, TContext, TOutput>

export declare function useForm<
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TTransformedValues = TFieldValues,
>(
  props?: UseFormProps<TFieldValues, TContext, TTransformedValues> & {
    schema?: never
    onSubmit?: SubmitHandler<TTransformedValues, void | Promise<void>>
    onInvalid?: SubmitErrorHandler<TFieldValues>
  },
): MacroFormReturn<TFieldValues, TContext, TTransformedValues>

export declare function useController<T>(
  field: FieldHandle<T>,
  options?: Omit<UseControllerProps<FieldValues, any>, 'control' | 'name'>,
): {
  field: Omit<ControllerRenderProps<FieldValues, any>, 'value' | 'onChange'> & {
    value: T
    onChange: (value: T | React.ChangeEvent<any>) => void
  }
  fieldState: ControllerFieldState
  formState: UseFormStateReturn<FieldValues>
}

export declare function useController<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
  TTransformedValues = TFieldValues,
>(
  props: UseControllerProps<TFieldValues, TName, TTransformedValues>,
): UseControllerReturn<TFieldValues, TName>

export declare function ErrorMessage<TFieldValues extends FieldValues = FieldValues>(
  props:
    | RhFErrorMessageProps<TFieldValues>
    | ((
        | { field: FieldHandle<any>; bind?: never }
        | { bind: FieldHandle<any>; field?: never }
      ) & {
        as?: React.ElementType
        render?: (data: { message: Message; messages?: MultipleFieldErrors }) => React.ReactNode
      }),
): React.ReactElement | null

export declare function Controller<T>(
  props: (
    | { field: FieldHandle<T>; bind?: never }
    | { bind: FieldHandle<T>; field?: never }
  ) & {
    shouldUnregister?: boolean
    disabled?: boolean
    defaultValue?: T
    render: (payload: {
      field: Omit<ControllerRenderProps<FieldValues, any>, 'value' | 'onChange'> & {
        value: T
        onChange: (value: T | React.ChangeEvent<any>) => void
      }
      fieldState: ControllerFieldState
      formState: UseFormStateReturn<FieldValues>
    }) => React.ReactElement
  },
): React.ReactElement

export declare function Controller<
  T,
  TProps extends Record<string, any>,
  TValueProp extends keyof TProps & string = 'value' & keyof TProps & string,
>(
  props: (
    | { field: FieldHandle<T>; bind?: never }
    | { bind: FieldHandle<T>; field?: never }
  ) & {
    as: React.ComponentType<TProps>
    valueProp?: TValueProp
    shouldUnregister?: boolean
    disabled?: boolean
    defaultValue?: T
  } & Omit<TProps, TValueProp | 'onChange' | 'onBlur' | 'name' | 'ref'>,
): React.ReactElement

export declare function Controller<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
  TTransformedValues = TFieldValues,
>(props: RhFControllerProps<TFieldValues, TName, TTransformedValues>): React.ReactElement

export declare function FormProvider<
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TTransformedValues = TFieldValues,
>(
  props:
    | RhFFormProviderProps<TFieldValues, TContext, TTransformedValues>
    | {
        bind: FormHandle
        children: React.ReactNode
      },
): React.ReactElement

export declare function Form<
  TInput extends FieldValues,
  TOutput = TInput,
  TContext = unknown,
>(
  props: Omit<React.FormHTMLAttributes<HTMLFormElement>, 'onSubmit' | 'children'> &
    Omit<UseFormProps<NoInfer<TInput>, TContext, NoInfer<TOutput>>, 'resolver' | 'disabled'> & {
      schema: StandardSchemaV1<TInput, TOutput>
      onSubmit?: SubmitHandler<NoInfer<TOutput>, void | Promise<void>>
      onInvalid?: SubmitErrorHandler<NoInfer<TInput>>
      children: (form: MacroFormReturn<TInput, TContext, TOutput>) => React.ReactNode
    },
): React.ReactElement

export declare function Form<
  TFieldValues extends FieldValues,
  TTransformedValues = TFieldValues,
>(props: RhFFormProps<TFieldValues, TTransformedValues>): React.ReactElement

declare module 'react' {
  interface FormHTMLAttributes<T> {
    bind?: FormHandle
  }
  interface InputHTMLAttributes<T> {
    field?: PasoNativeFieldAttribute
    bind?: FieldHandle<any>
    shouldUnregister?: boolean
    deps?: FieldHandle<any> | FieldHandle<any>[]
  }
  interface SelectHTMLAttributes<T> {
    field?: PasoNativeFieldAttribute
    bind?: FieldHandle<any>
    shouldUnregister?: boolean
    deps?: FieldHandle<any> | FieldHandle<any>[]
  }
  interface TextareaHTMLAttributes<T> {
    field?: PasoNativeFieldAttribute
    bind?: FieldHandle<any>
    shouldUnregister?: boolean
    deps?: FieldHandle<any> | FieldHandle<any>[]
  }
  namespace JSX {
    interface IntrinsicAttributes {
      bind?: FieldHandle<any> | FormHandle
      valueProp?: string
    }
  }
}
