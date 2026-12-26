import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { transformSource } from './transform.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const fixturesDir = path.join(root, 'fixtures')
const outDir = path.join(root, 'tmp', 'compiled')

fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(outDir, { recursive: true })

const files = fs
  .readdirSync(fixturesDir)
  .filter((f) => (f.endsWith('.tsx') || f.endsWith('.ts')) && !f.endsWith('.typecheck.tsx'))
  .sort()

for (const file of files) {
  const inputPath = path.join(fixturesDir, file)
  const source = fs.readFileSync(inputPath, 'utf8')
  const { code } = transformSource(source, { filename: file })
  const outPath = path.join(outDir, file)
  fs.writeFileSync(outPath, code + '\n', 'utf8')
  console.log(`Transformed ${file} -> tmp/compiled/${file}`)
}
