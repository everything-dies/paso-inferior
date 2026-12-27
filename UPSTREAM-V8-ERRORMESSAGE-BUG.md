# Upstream Bug Report: `ErrorMessageProps` omits `TTransformedValues` on `control` in `react-hook-form@8`

> **Status:** Submitted as PR https://github.com/react-hook-form/react-hook-form/pull/14248 on 2026-12-27.

## Summary

In `react-hook-form@8.0.0-beta.6`, `ErrorMessageProps` defines `control?: Control<TFieldValues>` without the `TContext` and `TTransformedValues` type parameters. When `useForm` uses a schema resolver whose transformed output differs from its input type (for example `z.coerce.number()` or `standardSchemaResolver` with transforms), `control` has type `Control<TInput, TContext, TOutput>` and fails strict TypeScript assignment to `<ErrorMessage control={control} name="..." />`.

By contrast, `<Watch>`, `<FormState>`, `<FieldArray>`, and `<Controller>` in `8.0.0-beta.6` already accept `TTransformedValues`.

## Minimal Reproduction

```tsx
import { ErrorMessage, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const schema = z.object({
  quantity: z.coerce.number().min(1),
})

export function Example() {
  const { register, control } = useForm({
    resolver: zodResolver(schema),
  })

  return (
    <form>
      <input {...register('quantity')} />
      {/* TS2322: Type 'Control<{ quantity: unknown }, any, { quantity: number }>'
          is not assignable to type 'Control<FieldValues>' */}
      <ErrorMessage control={control} name="quantity" as="p" />
    </form>
  )
}
```

## Current Definition (`dist/errorMessage.d.ts`)

```ts
export type ErrorMessageProps<TFieldValues extends FieldValues = FieldValues> = {
  as?: React.ElementType;
  control?: Control<TFieldValues>;
  name: FieldPath<TFieldValues> | `root.${string}` | 'root';
  render?: (data: {
    message: Message;
    messages?: MultipleFieldErrors;
  }) => React.ReactNode;
};
```

## Proposed Fix

Align `ErrorMessageProps` and `ErrorMessage` with `Watch` / `FormState` / `Controller`:

```ts
export type ErrorMessageProps<
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TTransformedValues = TFieldValues,
> = {
  as?: React.ElementType;
  control?: Control<TFieldValues, TContext, TTransformedValues>;
  name: FieldPath<TFieldValues> | `root.${string}` | 'root';
  render?: (data: {
    message: Message;
    messages?: MultipleFieldErrors;
  }) => React.ReactNode;
};
```
