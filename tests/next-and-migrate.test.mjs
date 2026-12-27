// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { withPasoInferior } from '../src/next.mjs'
import { migrateSource } from '../src/migrate.mjs'
import { transformSource } from '../src/transform.mjs'

const require = createRequire(import.meta.url)
const loader = require('../src/loader.cjs')
const cliPath = fileURLToPath(new URL('../bin/paso-inferior.mjs', import.meta.url))

function runLoader(source, resourcePath = '/app/Form.tsx', options = {}) {
  return new Promise((resolve, reject) => {
    const ctx = {
      resourcePath,
      getOptions: () => options,
      async: () => (err, code, map) => {
        if (err) reject(err)
        else resolve({ code, map })
      },
    }
    loader.call(ctx, source, null)
  })
}

describe('Next.js & Webpack/Turbopack loader', () => {
  it('wires both turbopack.rules and webpack pre-loader while preserving user config', () => {
    let calledUserWebpack = false
    const cfg = withPasoInferior({
      reactStrictMode: true,
      turbopack: {
        rules: {
          '*.tsx': { loaders: [{ loader: 'existing-loader' }] },
        },
      },
      webpack(config) {
        calledUserWebpack = true
        return config
      },
    })

    expect(cfg.reactStrictMode).toBe(true)
    expect(cfg.turbopack.rules['*.tsx'].loaders).toHaveLength(2)
    expect(cfg.turbopack.rules['*.tsx'].loaders[0].loader).toBe('existing-loader')
    expect(cfg.turbopack.rules['*.tsx'].loaders[1].loader).toMatch(/loader\.cjs$/)
    expect(cfg.turbopack.rules['*.ts'].loaders[0].loader).toMatch(/loader\.cjs$/)

    const wpConfig = cfg.webpack({ module: { rules: [{ test: /\.css$/ }] } }, {})
    expect(calledUserWebpack).toBe(true)
    expect(wpConfig.module.rules[0].enforce).toBe('pre')
    expect(wpConfig.module.rules[0].use[0].loader).toMatch(/loader\.cjs$/)
  })

  it('transforms macro files with source maps and skips untouched files', async () => {
    const plain = `export const Hello = () => <p>hi</p>`
    const untouched = await runLoader(plain, '/app/Hello.tsx')
    expect(untouched.code).toBe(plain)

    const macroSrc = `
      import { useForm } from '@everything-dies/paso-inferior'
      export function Login({ onSave }: { onSave: (d: { email: string }) => void }) {
        const f = useForm({ defaultValues: { email: '' }, onSubmit: onSave })
        return (
          <form bind={f}>
            <input bind={f.email} />
          </form>
        )
      }
    `
    const out = await runLoader(macroSrc, '/app/Login.tsx')
    expect(out.code).toContain('from "react-hook-form"')
    expect(out.code).toContain('register("email")')
    expect(out.code).not.toContain('bind={')
    expect(out.map).toBeTruthy()
    expect(out.map.version).toBe(3)
  })
})

describe('migrateSource codemod and CLI', () => {
  it('migrates register, Controller, ErrorMessage, handleSubmit, standardSchemaResolver, and preserves extra RHF methods', () => {
    const input = `
      import { Controller, ErrorMessage, useForm } from 'react-hook-form'
      import { standardSchemaResolver } from '@hookform/resolvers/standard-schema'

      export function TicketForm({ schema, save, PriorityPicker }) {
        const { register, control, handleSubmit, reset } = useForm({
          resolver: standardSchemaResolver(schema),
          defaultValues: { email: '', age: 18, priority: 'normal', custom: '' },
        })
        return (
          <form onSubmit={handleSubmit(save)}>
            <input {...register('email', { shouldUnregister: true })} />
            <ErrorMessage control={control} name="email" as="p" />
            <input type="number" {...register('age', { valueAsNumber: true })} />
            <Controller
              control={control}
              name="priority"
              render={({ field }) => <PriorityPicker {...field} size="sm" />}
            />
            <input {...register('custom', { required: 'Custom rule kept' })} />
            <button type="button" onClick={() => reset()}>Reset</button>
          </form>
        )
      }
    `

    const res = migrateSource(input, { filename: 'TicketForm.tsx', verify: true })
    expect(res.changed).toBe(true)
    expect(res.stats).toEqual({
      registers: 2,
      controllers: 1,
      errorMessages: 1,
      forms: 1,
      resolvers: 1,
    })

    // Rewrote imports cleanly (dropped Controller & standardSchemaResolver, kept ErrorMessage)
    expect(res.code).toContain('from "@everything-dies/paso-inferior"')
    expect(res.code).not.toContain('@hookform/resolvers/standard-schema')
    expect(res.code).not.toMatch(/\bController\b/)
    expect(res.code).toContain('useForm(schema,')
    expect(res.code).toContain('<form bind={f} onSubmit={save}>')
    expect(res.code).toContain('<input bind={f.email} shouldUnregister />')
    expect(res.code).toContain('<ErrorMessage bind={f.email} as="p" />')
    expect(res.code).toContain('<input type="number" bind={f.age} />')
    expect(res.code).toContain('<f.priority as={PriorityPicker} size="sm" />')
    // Kept custom register rule + rewrote reset -> f.reset
    expect(res.code).toContain('f.register(\'custom\'')
    expect(res.code).toContain('f.reset()')

    // Round-trip compilation back to pure RHF v8 succeeds cleanly
    const compiled = transformSource(res.code, { filename: 'TicketForm.tsx' })
    expect(compiled.changed).toBe(true)
    expect(compiled.code).toContain('from "react-hook-form"')
    expect(compiled.code).toContain('standardSchemaResolver')
    expect(compiled.code).toContain('valueAsNumber: true')
  })

  it('runs CLI dry-run by default and applies updates with --write', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'paso-migrate-'))
    const file = path.join(dir, 'Simple.tsx')
    const before = `import { useForm } from 'react-hook-form'\nexport function Simple({ onSave }) {\n  const { register, handleSubmit } = useForm()\n  return <form onSubmit={handleSubmit(onSave)}><input {...register('name')} /></form>\n}\n`
    writeFileSync(file, before, 'utf8')

    try {
      const dryOut = execFileSync(process.execPath, [cliPath, 'migrate', dir], { encoding: 'utf8' })
      expect(dryOut).toContain('would update')
      expect(readFileSync(file, 'utf8')).toBe(before)

      const writeOut = execFileSync(process.execPath, [cliPath, 'migrate', dir, '--write'], { encoding: 'utf8' })
      expect(writeOut).toContain('updated')
      const after = readFileSync(file, 'utf8')
      expect(after).toContain('@everything-dies/paso-inferior')
      expect(after).toContain('bind={f.name}')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
