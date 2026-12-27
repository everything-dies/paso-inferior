import { describe, expect, it } from 'vitest'
import { transformSource, MacroTransformError } from '../src/transform.mjs'
import type { PasoFieldAttributeTypes } from '../src/index.d.ts'

describe('externalForms (host-framework injected forms)', () => {
  it('lowers hookless injected forms to pure RHF v8 JSX with zero hooks and preserves field={...} when nativeAttr is "bind"', () => {
    const source = `
      export default ({ forms: { signIn }, handlers: { submit } }) => (
        <form onSubmit={submit} noValidate>
          <input bind={signIn.username} aria-invalid={!!signIn.username.error} />
          {signIn.username.error && <span>{signIn.username.error}</span>}
          <input field={signIn.fields.password} type="password" />
          <FieldError field={signIn.fields.password}>Required</FieldError>
          <Category field={signIn.fields.role} />
          <signIn.role as={RolePicker} label="Role" />
          <p>{signIn.username.value}</p>
          <button disabled={signIn.isSubmitting} type="submit">Go</button>
        </form>
      )
    `
    const result = transformSource(source, {
      filename: 'render.tsx',
      externalForms: [
        {
          formId: 'signIn',
          controlExpr: 'signIn.control',
          nativeAttr: 'bind',
          preserveRuntimeRefs: true,
          noHooks: true,
        },
      ],
    })

    expect(result.changed).toBe(true)
    // Lowered native `bind` to signIn.control.register
    expect(result.code).toContain('...signIn.control.register("username")')
    // Preserved host-framework `field={...}` untouched on native and custom components
    expect(result.code).toContain('field={signIn.fields.password}')
    expect(result.code).toContain('<FieldError field={signIn.fields.password}>')
    expect(result.code).toContain('<Category field={signIn.fields.role} />')
    // Lowered inline `.error`, `<as>`, `.value`, and `.isSubmitting` to RHF v8 JSX components
    expect(result.code).toContain('FormState as _rhf_')
    expect(result.code).toContain('ErrorMessage as _rhf_')
    expect(result.code).toContain('Controller as _rhf_')
    expect(result.code).toContain('Watch as _rhf_')
    expect(result.code).toContain('control={signIn.control.control}')
    expect(result.code).toContain('name="role"')
    expect(result.code).toContain('name="username"')
    // Zero hooks emitted
    expect(result.code).not.toMatch(/\buse(?:Form|Watch|FormState|FieldArray|Controller)\b/)
  })

  it('returns changed: false when externalForms are configured but no macro syntax is used', () => {
    const source = `
      export default ({ forms: { signIn }, handlers: { submit } }) => (
        <form onSubmit={submit}>
          <input field={signIn.fields.username} />
        </form>
      )
    `
    const result = transformSource(source, {
      filename: 'render.tsx',
      externalForms: [
        {
          formId: 'signIn',
          controlExpr: 'signIn.control',
          nativeAttr: 'bind',
          preserveRuntimeRefs: true,
          noHooks: true,
        },
      ],
    })

    expect(result.changed).toBe(false)
    expect(result.code).toBe(source)
  })

  it('throws RHF_HOOKS_DISALLOWED when noHooks is true and a reactive read is hoisted outside JSX', () => {
    const source = `
      export default ({ forms: { signIn } }) => {
        const current = signIn.username.value
        return <p>{current}</p>
      }
    `
    expect(() =>
      transformSource(source, {
        filename: 'render.tsx',
        externalForms: [
          {
            formId: 'signIn',
            controlExpr: 'signIn.control',
            nativeAttr: 'bind',
            preserveRuntimeRefs: true,
            noHooks: true,
          },
        ],
      }),
    ).toThrow(MacroTransformError)

    try {
      transformSource(source, {
        filename: 'render.tsx',
        externalForms: [
          {
            formId: 'signIn',
            controlExpr: 'signIn.control',
            nativeAttr: 'bind',
            preserveRuntimeRefs: true,
            noHooks: true,
          },
        ],
      })
    } catch (err: any) {
      expect(err.code).toBe('RHF_HOOKS_DISALLOWED')
    }
  })

  it('supports pre-destructured fieldAliases with custom runtimeSource', () => {
    const source = `
      export default ({ forms: { signIn: { fields: { username } } } }) => (
        <div>
          <input bind={username} />
          <span>{username.value}</span>
        </div>
      )
    `
    const result = transformSource(source, {
      filename: 'render.tsx',
      runtimeSource: '@everything-dies/paso-inferior',
      externalForms: [
        {
          controlExpr: 'username.form',
          fieldAliases: { username: 'username' },
          nativeAttr: 'bind',
          preserveRuntimeRefs: true,
          noHooks: true,
        },
      ],
    })

    expect(result.changed).toBe(true)
    expect(result.code).toContain('from "@everything-dies/paso-inferior"')
    expect(result.code).toContain('...username.form.register("username")')
    expect(result.code).toContain('control={username.form.control}')
  })

  it('exposes PasoFieldAttributeTypes for conflict-free module augmentation', () => {
    type Keys = keyof PasoFieldAttributeTypes
    const key: Keys = 'paso'
    expect(key).toBe('paso')
  })
})
