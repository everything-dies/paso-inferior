# @everything-dies/paso-inferior

Zero-runtime build-time field bindings for **React Hook Form v8**.

Write minimal, strictly typed form code with no spread operators and no string field paths. At build time, the Vite or Babel plugin lowers every macro construct 1:1 into pure `react-hook-form` v8 primitives (`register`, `ErrorMessage`, `Controller`, `useController`, `Watch`, `FormState`, `useFieldArray`, `FieldArray`) — shipping **zero custom runtime code** and keeping **100% API parity** with React Hook Form v8.

- **Full RHF v8 Docs Mirror (paso-inferior syntax):** https://everything-dies.github.io/paso-inferior-docs/
- **Side-by-side Playground (8 RHF v8 guides + 12 stress cases):** https://everything-dies.github.io/paso-inferior/
- **npm:** https://www.npmjs.com/package/@everything-dies/paso-inferior
- **React Hook Form Discussion:** https://github.com/orgs/react-hook-form/discussions/14244

---

## Background & Origin

This package started from [react-hook-form/react-hook-form#14229](https://github.com/react-hook-form/react-hook-form/pull/14229). In that pull request, the author of React Hook Form recommended building the macro layer as a standalone package first, and endorsed publishing it under the `everything-dies` organization with a thumbs-up reaction on [the follow-up comment](https://github.com/react-hook-form/react-hook-form/pull/14229#issuecomment-8065633205).

It continues the compile-time form ergonomics lineage of:
- [`uniform`](https://github.com/fernandocamargo/uniform) — a Babel macro eliminating Formik boilerplate (2021)
- [`death-by-a-thousand-cuts`](https://github.com/everything-dies/death-by-a-thousand-cuts/blob/main/framework/readme.md#presentational-forms) — presentational form bindings in a custom Vite framework

---

## Before & After

### Plain React Hook Form v8 (49 lines, 6 imports)

```tsx
import { Controller, ErrorMessage, FormState, Watch, useFieldArray, useForm } from 'react-hook-form'
import { standardSchemaResolver } from '@hookform/resolvers/standard-schema'

const { register, control, handleSubmit } = useForm({
  resolver: standardSchemaResolver(schema),
  defaultValues: { priority: 'normal', showMore: false, email: '', passengers: [{ name: '' }] },
})
const { fields, append, remove } = useFieldArray({ control, name: 'passengers' })

<form onSubmit={handleSubmit(save)} noValidate>
  <Controller
    control={control}
    name="priority"
    render={({ field }) => <PriorityPicker {...field} />}
  />
  <input type="checkbox" {...register('showMore')} />
  <Watch
    control={control}
    name="showMore"
    render={(showMore) =>
      showMore && (
        <>
          <input {...register('email', { shouldUnregister: true })} />
          <ErrorMessage control={control} name="email" as="p" />
        </>
      )
    }
  />
  {fields.map((row, index) => (
    <div key={row.key}>
      <input {...register(`passengers.${index}.name`)} />
      <ErrorMessage control={control} name={`passengers.${index}.name`} as="p" />
      <button type="button" onClick={() => remove(index)}>Remove</button>
    </div>
  ))}
  <button type="button" onClick={() => append({ name: '' })}>Add</button>
  <FormState
    control={control}
    render={({ isSubmitting }) => (
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Saving...' : 'Save'}
      </button>
    )}
  />
</form>
```

### With `@everything-dies/paso-inferior` (23 lines, 1 import, 0 B runtime)

```tsx
import { useForm } from '@everything-dies/paso-inferior'

const f = useForm(schema, {
  defaultValues: { priority: 'normal', showMore: false, email: '', passengers: [{ name: '' }] },
  onSubmit: save,
})

<form bind={f}>
  <f.priority as={PriorityPicker} />
  <input type="checkbox" bind={f.showMore} />
  {f.showMore.value && (
    <>
      <input bind={f.email} shouldUnregister />
      {f.email.error && <p>{f.email.error}</p>}
    </>
  )}
  {f.passengers.map((row) => (
    <div key={row.key}>
      <input bind={row.name} />
      {row.name.error && <p>{row.name.error}</p>}
      <button type="button" onClick={row.remove}>Remove</button>
    </div>
  ))}
  <button type="button" onClick={() => f.passengers.append({ name: '' })}>Add</button>
  <button type="submit" disabled={f.isSubmitting}>
    {f.isSubmitting ? 'Saving...' : 'Save'}
  </button>
</form>
```

Flat handles (`const f = useForm(...)`), destructured handles (`const { fields: { email } } = useForm(...)`), and zero-hook `<Form schema={...}>{(f) => ...}</Form>` all compile to identical pure React Hook Form v8 code.

---

## Setup

### Vite (recommended)

Place `pasoInferior()` before `@vitejs/plugin-react` (it also sets `enforce: 'pre'` so it runs ahead of JSX compilation and React Compiler):

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { pasoInferior } from '@everything-dies/paso-inferior/vite'

export default defineConfig({
  plugins: [pasoInferior(), react()],
})
```

### Next.js (Turbopack & Webpack)

```ts
import { withPasoInferior } from '@everything-dies/paso-inferior/next'

export default withPasoInferior({
  // your Next.js config
})
```

`withPasoInferior` wires `@everything-dies/paso-inferior/loader` into both `turbopack.rules` and Webpack (`enforce: 'pre'`), so it runs before JSX compilation and React Compiler.

### Babel (Webpack / Jest / Expo)

```js
import { pasoInferiorBabel } from '@everything-dies/paso-inferior/babel'

export default {
  plugins: [pasoInferiorBabel()],
}
```

### Codemod (Migrate Existing RHF Forms)

Preview migrations in dry-run mode (default), then pass `--write` to apply:

```bash
npx @everything-dies/paso-inferior migrate src/
npx @everything-dies/paso-inferior migrate src/ --write
```

Every migrated file is automatically verified through `transformSource` before writing, leaving complex custom `register(...)` validation rules untouched.

### Host-Framework Integration (`externalForms`)

Frameworks that inject forms into hookless render layers can invoke `transformSource` directly with `externalForms` and `noHooks: true` — compiling `bind={...}`, inline `.error` / `.value`, `<field as={Widget} />`, and form-state reads into pure RHF v8 JSX components without emitting any hooks.

Used in production by [`@everything-dies/death-by-a-thousand-cuts`](https://github.com/everything-dies/death-by-a-thousand-cuts) (`0.7.0+`) and the [Stockroom](https://github.com/fernandocamargo/framework-demo) showcase app.

---

## What Compiles to What

| Consumer code | Compiled RHF v8 output |
|---|---|
| `useForm({ schema, onSubmit, onInvalid })` | `useForm({ resolver: standardSchemaResolver(schema) })` + `handleSubmit(onSubmit, onInvalid)` |
| `<form onSubmit={submit}>` | `<form onSubmit={handleSubmit(onSubmit, onInvalid)}>` |
| `<input field={email} />` | `<input {...register("email")} />` |
| `<input type="number" field={age} />` | `<input type="number" {...register("age", { valueAsNumber: true })} />` |
| `<input type="date" field={birthday} />` | `<input type="date" {...register("birthday", { valueAsDate: true })} />` |
| `<input field={x} shouldUnregister deps={y} />` | `<input {...register("x", { shouldUnregister: true, deps: "y" })} />` |
| `<ErrorMessage field={email} as="p" />` | `<ErrorMessage control={control} name="email" as="p" />` |
| `<DateField field={checkIn} />` | `<DateField field={{ control, name: "checkIn" }} />` (widget calls v8 `useController(field)`) |
| `<Controller field={checkOut} render={...} />` | `<Controller control={control} name="checkOut" render={...} />` |
| `{showMore.value && ...}` / `placeholder={name.value}` | `<Watch control={control} name={...} render={...} />` (isolated re-renders) |
| `passengers.map((row) => ...)` + `passengers.append(...)` | `useFieldArray({ control, name: "passengers" })` using v8 `row.key` |
| Nested `row.fields.bags.map(...)` | `<FieldArray control={control} name={`passengers.${i}.bags`} render={...} />` |
| `<button disabled={state.isSubmitting}>` | `<FormState control={control} render={({ isSubmitting }) => ...} />` |
| `setError(email, ...)`, `setValue`, `getValues`, `trigger`, `setFocus`, `resetField`, `clearErrors`, `getFieldState` | Passes string or template-literal path directly to RHF v8 |

Every raw React Hook Form v8 export (`useForm`, `FormProvider`, `useFormContext`, `createFormControl`, `Form`, `Watch`, `FormState`, `FieldArray`, `Controller`, `ErrorMessage`, etc.) is re-exported 1:1 from `@everything-dies/paso-inferior` and works untouched in the same file.

See [SHOWCASE.md](./SHOWCASE.md) for all 11 verified examples and `npm run playground` to interact with them live in Vite.

---

## Compiler Safety Guarantees

- **Zero custom runtime:** The package entry is literally `export * from 'react-hook-form'`. All macro syntax disappears at build time.
- **Unforgeable anti-collision namespacing:** All generated imports, destructured bindings, and helper variables are prefixed with `_rhf_<sha256(filename + code)>_` and allocated through Babel's `scope.generateUidIdentifier`, preventing collisions across multiple `useForm()` calls, shadowed identifiers, or adversarial input.
- **Source maps:** Emits v3 source maps mapping compiled lines back to original consumer source lines.
- **Fail-fast diagnostics:** Escaping handles (`console.log(email)`), dynamic handles (`field={cond ? a : b}`), invalid HTML targets (`<div field={email} />`), duplicate `register`, or `.value` / `state.*` reads inside callbacks fail at build time with structured `MacroTransformError` codes and `file:line:column` positions.

---

## Name

<p align="left">
  <a href="https://en.wikipedia.org/wiki/Paso_inferior">
    <img src="https://upload.wikimedia.org/wikipedia/en/a/a1/Paso_inferior_CD.jpg" alt="Corrupted — Paso inferior (1997) album cover" width="200" />
  </a>
</p>

Named after ***Paso inferior*** (1997), the debut full-length studio album and 41-minute title track by **Corrupted** (Osaka, Japan; released on Frigidity Discos, artwork by Masahiko Ohno). *Paso inferior* means *"underpass"* or *"lower pass"* — a fitting name for a build-time compiler pass that runs silently underneath your forms.

## License

MIT
