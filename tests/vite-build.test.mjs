import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { describe, expect, it } from 'vitest'
import { pasoInferior } from '../src/vite.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')

describe('Vite 8 plugin + source maps + production bundle', () => {
  it('skips untouched files and emits valid source maps for macro files', () => {
    const plugin = pasoInferior()
    expect(plugin.enforce).toBe('pre')
    expect(plugin.transform('export const x = 1', 'plain.ts')).toBeNull()
    expect(plugin.transform('body { color: red }', 'app.css')).toBeNull()

    const src = fs.readFileSync(path.join(root, 'fixtures/case1-basic.tsx'), 'utf8')
    const out = plugin.transform(src, path.join(root, 'fixtures/case1-basic.tsx'))
    expect(out).not.toBeNull()
    expect(out.code).not.toContain('@everything-dies/paso-inferior')
    expect(out.map).toBeTruthy()
    expect(out.map.version).toBe(3)
    expect(out.map.sources[0]).toContain('case1-basic.tsx')
    expect(typeof out.map.mappings).toBe('string')
    expect(out.map.mappings.length).toBeGreaterThan(10)
  })

  it('produces a real Vite 8 production bundle with zero macro runtime and valid source maps', async () => {
    const outDir = path.join(root, 'tmp/vite-dist')
    const entryPath = path.join(root, 'tmp/vite-entry.tsx')
    fs.mkdirSync(path.dirname(entryPath), { recursive: true })
    fs.writeFileSync(
      entryPath,
      [
        "export * from '../fixtures/case1-basic'",
        "export * from '../fixtures/case2-controlled'",
        "export * from '../fixtures/case3-watch'",
        "export * from '../fixtures/case4-list'",
        "export * from '../fixtures/case5-server-state-parity'",
        "export * from '../fixtures/case6-collisions'",
        "export * from '../fixtures/case7-crossfield-radio'",
        "export * from '../fixtures/case8-imperative'",
        "export * from '../fixtures/case9-transforms'",
        "export * from '../fixtures/case10-provider-dirty'",
      ].join('\n'),
      'utf8',
    )

    await build({
      root,
      logLevel: 'silent',
      plugins: [pasoInferior()],
      resolve: {
        alias: {
          '@everything-dies/paso-inferior': path.join(root, 'src/index.mjs'),
        },
      },
      build: {
        outDir,
        emptyOutDir: true,
        sourcemap: true,
        lib: {
          entry: entryPath,
          formats: ['es'],
          fileName: 'bundle',
        },
        rollupOptions: {
          external: [
            'react',
            'react/jsx-runtime',
            'react-dom',
            'react-hook-form',
            '@hookform/resolvers/standard-schema',
            'zod',
          ],
        },
      },
    })

    const builtFile = fs.existsSync(path.join(outDir, 'bundle.js'))
      ? path.join(outDir, 'bundle.js')
      : path.join(outDir, 'bundle.mjs')
    const bundleJs = fs.readFileSync(builtFile, 'utf8')
    const bundleMap = JSON.parse(fs.readFileSync(`${builtFile}.map`, 'utf8'))

    expect(bundleJs).not.toContain('@everything-dies/paso-inferior')
    expect(bundleJs).toContain('react-hook-form')
    expect(bundleMap.version).toBe(3)
    expect(bundleMap.sources.some((s) => s.includes('case1-basic.tsx'))).toBe(true)
    expect(bundleMap.sources.some((s) => s.includes('case10-provider-dirty.tsx'))).toBe(true)
  })
})
