import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { transformSource } from './transform.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')

function compileDir(srcRel, outRel, filterFn) {
  const srcDir = path.join(root, srcRel)
  const outDir = path.join(root, outRel)

  if (!fs.existsSync(srcDir)) return

  fs.rmSync(outDir, { recursive: true, force: true })
  fs.mkdirSync(outDir, { recursive: true })

  const files = fs.readdirSync(srcDir).filter(filterFn).sort()

  for (const file of files) {
    const inputPath = path.join(srcDir, file)
    const source = fs.readFileSync(inputPath, 'utf8')
    const { code } = transformSource(source, { filename: file })
    const outPath = path.join(outDir, file)
    fs.writeFileSync(outPath, code + '\n', 'utf8')
    console.log(`Transformed ${srcRel}/${file} -> ${outRel}/${file}`)
  }
}

compileDir(
  'fixtures',
  'tmp/compiled',
  (f) => (f.endsWith('.tsx') || f.endsWith('.ts')) && !f.endsWith('.typecheck.tsx'),
)

compileDir(
  'docs-mirror',
  'tmp/compiled-docs',
  (f) => f.endsWith('.paso.tsx'),
)
