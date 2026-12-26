import * as rhf from 'react-hook-form'
import * as macroEntry from '../src/index.mjs'
import { describe, expect, it } from 'vitest'

describe('100% RHF v8 runtime export parity', () => {
  it('re-exports every runtime symbol from react-hook-form@8.0.0-beta.6 identically', () => {
    const isRealExport = (k: string) => k !== 'default' && k !== 'module.exports'
    const rhfKeys = Object.keys(rhf).filter(isRealExport).sort()
    const macroKeys = Object.keys(macroEntry).filter(isRealExport).sort()

    expect(macroKeys).toEqual(rhfKeys)
    expect(rhfKeys).toEqual(
      expect.arrayContaining([
        'Controller',
        'ErrorMessage',
        'FieldArray',
        'Form',
        'FormProvider',
        'FormState',
        'Watch',
        'createFormControl',
        'useController',
        'useFieldArray',
        'useForm',
        'useFormContext',
        'useFormState',
        'useWatch',
      ]),
    )

    for (const key of rhfKeys) {
      expect((macroEntry as Record<string, unknown>)[key]).toBe(
        (rhf as Record<string, unknown>)[key],
      )
    }
  })
})
