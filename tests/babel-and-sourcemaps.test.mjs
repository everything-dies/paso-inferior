import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as parser from '@babel/parser'
import traverseMod from '@babel/traverse'
import generateMod from '@babel/generator'
import { describe, expect, it } from 'vitest'
import { pasoInferiorBabel } from '../src/babel.mjs'
import { transformSource } from '../src/transform.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const traverse = traverseMod.default ?? traverseMod
const generate = generateMod.default ?? generateMod

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const B64_IDX = Object.fromEntries([...B64].map((c, i) => [c, i]))

function decodeVlqSegment(str) {
  const out = []
  let i = 0
  while (i < str.length) {
    let shift = 0
    let result = 0
    let digit
    do {
      digit = B64_IDX[str[i++]]
      result += (digit & 31) << shift
      shift += 5
    } while (digit & 32)
    out.push(result & 1 ? -(result >> 1) : result >> 1)
  }
  return out
}

function findMappedOriginalLine(map, generatedLine1Based) {
  const lines = map.mappings.split(';')
  let origLine = 0
  for (let genLine = 0; genLine < lines.length; genLine++) {
    const segs = lines[genLine].split(',').filter(Boolean)
    const mappedOnThisLine = []
    for (const seg of segs) {
      const fields = decodeVlqSegment(seg)
      if (fields.length >= 4) {
        origLine += fields[2]
        mappedOnThisLine.push(origLine + 1)
      }
    }
    if (genLine + 1 === generatedLine1Based) {
      return mappedOnThisLine
    }
  }
  return []
}

describe('Standalone Babel plugin & source-map line fidelity', () => {
  it('transforms consumer code cleanly through pasoInferiorBabel()', () => {
    const filename = path.join(root, 'fixtures/case1-basic.tsx')
    const code = fs.readFileSync(filename, 'utf8')
    const ast = parser.parse(code, { sourceType: 'module', plugins: ['typescript', 'jsx'] })

    const plugin = pasoInferiorBabel()({
      parse: (src, opts) => parser.parse(src, { sourceType: 'module', ...opts }),
    })

    traverse(ast, plugin.visitor, undefined, {
      file: { code },
      filename,
    })

    const out = generate(ast, {}, code).code
    expect(out).not.toContain('@everything-dies/paso-inferior')
    expect(out).toContain('react-hook-form')
    expect(out).toContain('valueAsNumber: true')
    expect(out).toMatch(/_rhf_[a-f0-9]{8}_register\d*\("user\.email"\)/)
  })

  it('maps compiled lines accurately back to original consumer source lines', () => {
    const filename = path.join(root, 'fixtures/case1-basic.tsx')
    const code = fs.readFileSync(filename, 'utf8')
    const srcLines = code.split('\n')
    const origEmailInputLine = srcLines.findIndex((l) => l.includes('aria-label="Email"')) + 1
    const origNestedInputLine = srcLines.findIndex((l) => l.includes('aria-label="User Email"')) + 1

    const { code: compiled, map } = transformSource(code, { filename })
    const outLines = compiled.split('\n')
    const genEmailInputLine = outLines.findIndex((l) => l.includes('aria-label="Email"')) + 1
    const genNestedInputLine = outLines.findIndex((l) => l.includes('aria-label="User Email"')) + 1

    expect(findMappedOriginalLine(map, genEmailInputLine)).toContain(origEmailInputLine)
    expect(findMappedOriginalLine(map, genNestedInputLine)).toContain(origNestedInputLine)
  })
})
