# @everything-dies/paso-inferior — 10-Case Verified Showcase

Every case below is **type-checked pre-transform (`tsc --noEmit`)**, **compiled live via Vite 8 (`enforce: 'pre'`) with source maps**, **bundled with zero custom runtime**, and **tested in jsdom against `react-hook-form@8.0.0-beta.6` and `zod@4`**.

*(Generated compiler identifiers are shortened from `_rhf_<sha256>_*` to `_h_*` below for readability; real builds use a content-dependent SHA-256 hash + Babel UID allocation.)*

---

## 1. Native inputs, number coercion, and errors (`case1-basic.tsx`)

**We write:**
```tsx
const { fields: { email, age }, submit } = useForm({
  schema: emailSchema,
  defaultValues: { email: '', age: 18 },
  onSubmit: save,
})

<form onSubmit={submit} noValidate>
  <input field={email} />
  <ErrorMessage field={email} as="p" />
  <input type="number" field={age} />
  <ErrorMessage field={age} as="p" />
  <button type="submit">Save</button>
</form>
```

**Compiles to (RHF v8):**
```tsx
const { register: _h_register, control: _h_control, handleSubmit: _h_handleSubmit } = useForm({
  resolver: _h_standardSchemaResolver(emailSchema),
  defaultValues: { email: '', age: 18 },
})

<form onSubmit={_h_handleSubmit(save)} noValidate>
  <input {..._h_register("email")} />
  <ErrorMessage control={_h_control} name="email" as="p" />
  <input type="number" {..._h_register("age", { valueAsNumber: true })} />
  <ErrorMessage control={_h_control} name="age" as="p" />
  <button type="submit">Save</button>
</form>
```

Also works identically with nested dot access (`fields.user.email` → `"user.email"`).

---

## 2. Controlled components: reusable widget + one-off `Controller` (`case2-controlled.tsx`)

**We write:**
```tsx
// Reusable consumer widget (written once; calls RHF v8 useController)
function DateField({ field, label }: { field: FieldHandle<Date | null>; label: string }) {
  const { field: input, fieldState: { error } } = useController(field)
  return (
    <div>
      <DatePicker label={label} selected={input.value} onChange={input.onChange} onBlur={input.onBlur} />
      {error && <p role="alert">{error.message}</p>}
    </div>
  )
}

// Form call site
<form onSubmit={submit} noValidate>
  <input field={guest} />
  <DateField field={checkIn} label="Check-in" />
  <Controller
    field={checkOut}
    render={({ field }) => <DatePicker label="Check-out" selected={field.value} onChange={field.onChange} />}
  />
  <button type="submit">Book</button>
</form>
```

**Compiles to (RHF v8):**
```tsx
<form onSubmit={_h_handleSubmit(save)} noValidate>
  <input {..._h_register("guest")} />
  <DateField field={{ control: _h_control, name: "checkIn" }} label="Check-in" />
  <Controller
    control={_h_control}
    name="checkOut"
    render={({ field }) => <DatePicker label="Check-out" selected={field.value} onChange={field.onChange} />}
  />
  <button type="submit">Book</button>
</form>
```

---

## 3. Live preview & conditional fields (`case3-watch.tsx`)

**We write:**
```tsx
<form onSubmit={submit} noValidate>
  <input field={firstName} />
  <input field={lastName} />
  <p>{`${firstName.value} ${lastName.value}`.trim()}</p>

  <input type="checkbox" field={showMore} />
  {showMore.value && <input field={developerType} shouldUnregister />}
  <button type="submit">Submit</button>
</form>
```

**Compiles to (RHF v8 — zero parent form re-renders on keystrokes/toggles):**
```tsx
<form onSubmit={_h_handleSubmit(save)} noValidate>
  <input {..._h_register("firstName")} />
  <input {..._h_register("lastName")} />
  <p>
    <_h_Watch
      control={_h_control}
      name={["firstName", "lastName"]}
      render={([_h_w_firstName, _h_w_lastName]) => `${_h_w_firstName} ${_h_w_lastName}`.trim()}
    />
  </p>

  <input type="checkbox" {..._h_register("showMore")} />
  <_h_Watch
    control={_h_control}
    name="showMore"
    render={(_h_w_showMore) =>
      _h_w_showMore && <input {..._h_register("developerType", { shouldUnregister: true })} />
    }
  />
  <button type="submit">Submit</button>
</form>
```

---

## 4. Dynamic object & flat primitive lists (`case4-list.tsx`)

**We write:**
```tsx
<form onSubmit={submit} noValidate>
  {passengers.map((row, index) => (
    <div key={row.key}>
      <input field={row.fields.name} />
      <ErrorMessage field={row.fields.name} as="p" />
      <button type="button" onClick={row.remove}>Remove</button>
    </div>
  ))}
  <button type="button" onClick={() => passengers.append({ name: '' })}>Add passenger</button>
  <button type="submit">Save</button>
</form>
```

**Compiles to (RHF v8 — native `row.key`, flat arrays supported via `row.field`):**
```tsx
const _h_arr_passengers = _h_useFieldArray({ control: _h_control, name: "passengers" })

<form onSubmit={_h_handleSubmit(save)} noValidate>
  {_h_arr_passengers.fields.map((row, index) => (
    <div key={row.key}>
      <input {..._h_register(`passengers.${index}.name`)} />
      <ErrorMessage control={_h_control} name={`passengers.${index}.name`} as="p" />
      <button type="button" onClick={() => _h_arr_passengers.remove(index)}>Remove</button>
    </div>
  ))}
  <button type="button" onClick={() => _h_arr_passengers.append({ name: '' })}>Add passenger</button>
  <button type="submit">Save</button>
</form>
```

---

## 5. Isolated `<FormState>`, server `setError`, `onInvalid`, and raw RHF v8 coexistence (`case5-server-state-parity.tsx`)

**We write:**
```tsx
const { fields: { email }, submit, state, setError } = useForm({
  schema: signUpSchema,
  onSubmit: async (values) => {
    const res = await signUpApi(values)
    if (!res.ok) setError(email, { message: res.message })
  },
  onInvalid: () => trackInvalid(),
})

<form onSubmit={submit} noValidate>
  <input field={email} />
  <ErrorMessage field={email} as="p" />
  <button type="submit" disabled={state.isSubmitting}>Sign up</button>
</form>
```

**Compiles to (RHF v8 — zero parent re-renders when `isSubmitting` flips):**
```tsx
<form onSubmit={_h_handleSubmit(async (values) => {
  const res = await signUpApi(values)
  if (!res.ok) setError("email", { message: res.message })
}, () => trackInvalid())} noValidate>
  <input {..._h_register("email")} />
  <ErrorMessage control={_h_control} name="email" as="p" />
  <_h_FormState
    control={_h_control}
    render={({ isSubmitting: _h_fs_isSubmitting }) => (
      <button type="submit" disabled={_h_fs_isSubmitting}>Sign up</button>
    )}
  />
</form>
```

---

## 6. Anti-collision stress case (`case6-collisions.tsx`)

Two independent `useForm()` calls in one component + shadowed `Watch`, `FormState`, `standardSchemaResolver`, `control`, `register`, `handleSubmit` + schema fields literally named `value`, `key`, and `remove` — all compile cleanly with content-hashed UIDs and context-aware `.value` resolution (`billingFields.price.value` as handle, `billingFields.price.value.value` as watched value).

---

## 7. Cross-field `deps` + radio group error (`case7-crossfield-radio.tsx`)

**We write:**
```tsx
<input type="password" field={password} deps={confirm} />
<ErrorMessage field={password} as="p" />

<input type="password" field={confirm} />
<ErrorMessage field={confirm} as="p" />

<fieldset>
  <input type="radio" value="free" field={plan} />
  <input type="radio" value="pro" field={plan} />
  <ErrorMessage field={plan} as="p" />
</fieldset>
```

**Compiles to (RHF v8):** `{..._h_register("password", { deps: "confirm" })}` and one `<ErrorMessage control={_h_control} name="plan" as="p" />`.

---

## 8. Imperative RHF methods with field handles (`case8-imperative.tsx`)

**We write:**
```tsx
setValue(email, 'ada@example.com', { shouldValidate: true })
getValues(email)
setFocus(email)
resetField(email)
trigger([name, email])
```

**Compiles to (RHF v8):** `setValue("email", ...)`, `getValues("email")`, `setFocus("email")`, `resetField("email")`, `trigger(["name", "email"])`.

---

## 9. Schema input vs transformed output types (`case9-transforms.tsx`)

`z.coerce.number()` and `z.string().trim().transform((s) => s.toUpperCase())` type `fields` from `SchemaInput` while `onSubmit` strictly receives `SchemaOutput` (`{ coupon: string; quantity: number }`).

---

## 10. `FormProvider` via `...methods` rest destructuring + isolated `state.isDirty` (`case10-provider-dirty.tsx`)

**We write:**
```tsx
const { fields: { title }, submit, state, ...methods } = useForm({
  schema: articleSchema,
  defaultValues: { title: '', summary: '' },
  onSubmit: save,
})

<FormProvider {...methods}>
  <form onSubmit={submit} noValidate>
    <input field={title} />
    <ErrorMessage field={title} as="p" />
    <NestedSummaryField />
    {state.isDirty && <p>Unsaved changes</p>}
    <button type="submit">Publish</button>
  </form>
</FormProvider>
```

**Compiles to (RHF v8):** binds `useForm(...)` to `_h_form` so `...methods` retains 100% of RHF's return object (`register`, `control`, `handleSubmit`, etc.) for `useFormContext()` in children, while `{state.isDirty && ...}` compiles to `<_h_FormState control={_h_form.control} ... />` with zero parent re-renders.

---

## 11. Nested dynamic field arrays + JSX attribute watching (`case11-nested-array-attr-watch.tsx`)

**We write:**
```tsx
<input field={nickname} />
<input placeholder={`Hello ${nickname.value || 'guest'}`} field={greeting} />

{passengers.map((passenger) => (
  <div key={passenger.key}>
    <input field={passenger.fields.name} />
    {passenger.fields.bags.map((bag) => (
      <div key={bag.key}>
        <input field={bag.fields.label} />
        <ErrorMessage field={bag.fields.label} as="p" />
        <button type="button" onClick={bag.remove}>Remove bag</button>
      </div>
    ))}
    <button type="button" onClick={() => passenger.fields.bags.append({ label: '' })}>
      Add bag
    </button>
  </div>
))}
```

**Compiles to (RHF v8):**
- `placeholder={`Hello ${nickname.value || 'guest'}`}` wraps only that `<input>` in `<_h_Watch control={_h_control} name="nickname" render={...} />` (0 parent re-renders).
- `passenger.fields.bags` (dynamic parent index) compiles inside each row's children to RHF v8 `<_h_FieldArray control={_h_control} name={`passengers.${pIndex}.bags`} render={(_h_arr_bags) => <>...</>} />` while preserving `key={passenger.key}` directly on the outer `<div>`.

