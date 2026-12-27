import { describe, expect, it } from 'vitest'
import { MacroTransformError, transformSource } from '../src/transform.mjs'

function expectMacroError(code: string, expectedCode: string) {
  try {
    transformSource(code, { filename: 'bad.tsx' })
    throw new Error(`Expected MacroTransformError(${expectedCode}), but transform succeeded`)
  } catch (err) {
    expect(err).toBeInstanceOf(MacroTransformError)
    const macroErr = err as MacroTransformError
    expect(macroErr.code).toBe(expectedCode)
    expect(macroErr.message).toContain('bad.tsx:')
    return macroErr
  }
}

describe('Unforgeable content-hash anti-collision', () => {
  it('survives a consumer deliberately typing _rhf_* internal names AND previous file hashes', () => {
    const base = `
      import { useForm } from '@everything-dies/paso-inferior'
      export function Sneaky() {
        const _rhf_useFieldArray = 'gotcha'
        const _rhf_control = 'gotcha'
        const _rhf_Watch = 'gotcha'
        const _rhf_i = 'gotcha'
        const { fields: { items, toggle }, submit } = useForm({
          defaultValues: { items: [{ name: '' }], toggle: false },
          onSubmit: () => {},
        })
        return (
          <form onSubmit={submit}>
            {items.map((row) => <input key={row.key} field={row.fields.name} />)}
            {toggle.value && <p>{_rhf_useFieldArray}{_rhf_control}{_rhf_Watch}{_rhf_i}</p>}
          </form>
        )
      }
    `
    const first = transformSource(base, { filename: 'sneaky.tsx' })
    expect(first.fileHash).toMatch(/^[a-f0-9]{8}$/)
    expect(first.code).toContain(`_rhf_${first.fileHash}_control`)
    expect(first.code).toContain(`_rhf_${first.fileHash}_Watch`)

    // Now the adversarial consumer copies the EXACT hash from the previous build into their source!
    const attacked = base.replace(
      "const _rhf_control = 'gotcha'",
      `const _rhf_${first.fileHash}_control = 'attack'`,
    )
    const second = transformSource(attacked, { filename: 'sneaky.tsx' })
    // Content changed -> hash changed -> zero collision possible!
    expect(second.fileHash).not.toBe(first.fileHash)
    expect(second.code).toContain(`const _rhf_${first.fileHash}_control = 'attack'`)
    expect(second.code).toContain(`_rhf_${second.fileHash}_control`)
  })

  it('ignores a locally shadowed useForm inside a nested function', () => {
    const src = `
      import { useForm } from '@everything-dies/paso-inferior'
      export function Outer() {
        function inner() {
          const useForm = () => ({ fields: { a: 1 } })
          const { fields: { a } } = useForm()
          return a
        }
        return <div>{inner()}</div>
      }
    `
    const { code } = transformSource(src, { filename: 'shadow.tsx' })
    // Shadowed inner useForm must stay completely intact
    expect(code).toContain('const {\n      fields: {\n        a\n      }\n    } = useForm()')
  })

  it('preserves 100% of RHF keys in ...rest destructuring (e.g. FormProvider)', () => {
    const src = `
      import { FormProvider, useForm } from '@everything-dies/paso-inferior'
      export function WithProvider({ save }: any) {
        const { fields: { email }, submit, ...methods } = useForm({
          defaultValues: { email: '' },
          onSubmit: save,
        })
        return (
          <FormProvider {...methods}>
            <form onSubmit={submit}>
              <input field={email} />
            </form>
          </FormProvider>
        )
      }
    `
    const { code, fileHash } = transformSource(src, { filename: 'provider.tsx' })
    // Binds useForm() to a hashed temp var, destructures RHF methods for React Compiler safety,
    // AND preserves 100% of keys in `methods` for FormProvider!
    expect(code).toContain(`const _rhf_${fileHash}_form = useForm`)
    expect(code).toContain(`register: _rhf_${fileHash}_register`)
    expect(code).toContain(`const {\n    ...methods\n  } = _rhf_${fileHash}_form`)
    expect(code).toContain(`_rhf_${fileHash}_register("email")`)
    expect(code).toContain(`_rhf_${fileHash}_handleSubmit(save)`)
  })

  it('supports renamed hyphenated keys and destructured state: { isSubmitting }', () => {
    const src = `
      import { useForm } from '@everything-dies/paso-inferior'
      export function HyphenForm({ save }: any) {
        const {
          fields: { 'first-name': firstName },
          state: { isSubmitting },
          submit,
        } = useForm({ defaultValues: { 'first-name': '' }, onSubmit: save })
        return (
          <form onSubmit={submit}>
            <input field={firstName} />
            <button disabled={isSubmitting}>Go</button>
          </form>
        )
      }
    `
    const { code } = transformSource(src, { filename: 'hyphen.tsx' })
    expect(code).toContain('register("first-name")')
    expect(code).toContain('FormState')
  })
})

describe('Adversarial / consumer-mistake boundary errors', () => {
  it('rejects passing both schema and resolver', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F({ schema, resolver }: any) {
        const { fields: { a } } = useForm({ schema, resolver })
        return <input field={a} />
      }
    `,
      'RHF_SCHEMA_AND_RESOLVER',
    )
  })

  it('rejects destructuring submit without onSubmit option', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F() {
        const { submit } = useForm({ defaultValues: { a: '' } })
        return <form onSubmit={submit} />
      }
    `,
      'RHF_SUBMIT_WITHOUT_ONSUBMIT',
    )
  })

  it('rejects passing onInvalid without onSubmit', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F({ report }: any) {
        const { fields: { a } } = useForm({ defaultValues: { a: '' }, onInvalid: report })
        return <input field={a} />
      }
    `,
      'RHF_ONINVALID_WITHOUT_ONSUBMIT',
    )
  })

  it('rejects leaking a flat form handle to runtime expressions', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F({ save }: any) {
        const f = useForm({ defaultValues: { email: '' }, onSubmit: save })
        console.log(f)
        return <form bind={f}><input bind={f.email} /></form>
      }
    `,
      'RHF_ESCAPED_MACRO_HANDLE',
    )
  })

  it('rejects <form bind={f}> without onSubmit on useForm or <form>', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F() {
        const f = useForm({ defaultValues: { email: '' } })
        return <form bind={f}><input bind={f.email} /></form>
      }
    `,
      'RHF_FORM_BIND_WITHOUT_ONSUBMIT',
    )
  })

  it('rejects <f.priority /> without as={Component}', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F({ save }: any) {
        const f = useForm({ defaultValues: { priority: 'low' }, onSubmit: save })
        return <form bind={f}><f.priority /></form>
      }
    `,
      'RHF_FIELD_ELEMENT_MISSING_AS',
    )
  })

  it('rejects reading field.error inside a callback', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F({ save }: any) {
        const f = useForm({ defaultValues: { email: '' }, onSubmit: save })
        return <button type="button" onClick={() => console.log(f.email.error)}>Check</button>
      }
    `,
      'RHF_ERROR_IN_CALLBACK_OR_BRANCH',
    )
  })

  it('rejects default value in fields destructuring', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F() {
        const { fields: { email = 'a@b.com' } } = useForm({ defaultValues: { email: '' } })
        return <input field={email} />
      }
    `,
      'RHF_FIELD_DEFAULT_VALUE',
    )
  })

  it('rejects rest destructuring on fields', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F() {
        const { fields: { email, ...others } } = useForm({ defaultValues: { email: '' } })
        return <input field={email} />
      }
    `,
      'RHF_REST_FIELDS',
    )
  })

  it('rejects dynamic computed lookup fields[key]', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F({ k }: any) {
        const { fields } = useForm({ defaultValues: { a: '' } })
        return <input field={fields[k]} />
      }
    `,
      'RHF_DYNAMIC_FIELD_PATH',
    )
  })

  it('rejects conditional dynamic handle in field={cond ? a : b}', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F({ cond }: any) {
        const { fields: { a, b } } = useForm({ defaultValues: { a: '', b: '' } })
        return <input field={cond ? a : b} />
      }
    `,
      'RHF_DYNAMIC_FIELD_HANDLE',
    )
  })

  it('rejects field={...} on invalid native HTML tags like <div>', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F() {
        const { fields: { email } } = useForm({ defaultValues: { email: '' } })
        return <div field={email} />
      }
    `,
      'RHF_INVALID_NATIVE_ELEMENT',
    )
  })

  it('rejects combining field={...} and {...register(...)} on the same input', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F() {
        const { fields: { email }, register } = useForm({ defaultValues: { email: '' } })
        return <input field={email} {...register('email')} />
      }
    `,
      'RHF_DUPLICATE_REGISTER',
    )
  })

  it('rejects leaking a compile-time handle to console.log or external runtime functions', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F() {
        const { fields: { email } } = useForm({ defaultValues: { email: '' } })
        console.log(email)
        return <input field={email} />
      }
    `,
      'RHF_ESCAPED_MACRO_HANDLE',
    )
  })

  it('rejects non-inline callback in passengers.map(renderRow)', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F({ renderRow }: any) {
        const { fields: { passengers } } = useForm({ defaultValues: { passengers: [] } })
        return <div>{passengers.map(renderRow)}</div>
      }
    `,
      'RHF_NON_INLINE_ARRAY_MAP',
    )
  })

  it('rejects destructuring row parameter in passengers.map(({ key }) => ...)', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F() {
        const { fields: { passengers } } = useForm({ defaultValues: { passengers: [{ name: '' }] } })
        return <div>{passengers.map(({ key, fields }) => <input key={key} field={fields.name} />)}</div>
      }
    `,
      'RHF_UNSUPPORTED_ROW_PARAM',
    )
  })

  it('rejects reading .value inside an inline JSX event handler callback', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F() {
        const { fields: { email } } = useForm({ defaultValues: { email: '' } })
        return <button onClick={() => alert(email.value)}>Show</button>
      }
    `,
      'RHF_VALUE_IN_CALLBACK_OR_BRANCH',
    )
  })

  it('rejects reading state.isDirty inside a callback', () => {
    expectMacroError(
      `
      import { useForm } from '@everything-dies/paso-inferior'
      export function F() {
        const { state } = useForm({ defaultValues: { email: '' } })
        return <button onClick={() => alert(state.isDirty)}>Check</button>
      }
    `,
      'RHF_STATE_IN_CALLBACK_OR_BRANCH',
    )
  })
})
