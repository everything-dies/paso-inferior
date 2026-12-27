#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { migrateSource } from '../src/migrate.mjs'

const SUPPORTED_EXT_RE = /\.[jt]sx?$/
const IGNORE_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.cache', 'coverage'])

function collectFiles(target) {
  if (!existsSync(target)) return []
  const st = statSync(target)
  if (st.isFile()) {
    return SUPPORTED_EXT_RE.test(target) ? [target] : []
  }
  const results = []
  for (const entry of readdirSync(target, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name)) continue
      results.push(...collectFiles(path.join(target, entry.name)))
    } else if (entry.isFile() && SUPPORTED_EXT_RE.test(entry.name)) {
      results.push(path.join(target, entry.name))
    }
  }
  return results
}

function printHelp() {
  console.log(`Usage: paso-inferior migrate [paths...] [--write]

Migrates React Hook Form v7/v8 components to @everything-dies/paso-inferior syntax.
Runs in dry-run mode by default; pass --write to apply edits in place.

Options:
  --write     Write migrated files to disk (default: dry-run)
  -h, --help  Show this help message
`)
}

const args = process.argv.slice(2)
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  printHelp()
  process.exit(0)
}

const command = args[0]
if (command !== 'migrate') {
  console.error(`Unknown command: "${command}". Run "paso-inferior --help" for usage.`)
  process.exit(1)
}

const write = args.includes('--write')
const targets = args.slice(1).filter((a) => !a.startsWith('-'))
const roots = targets.length > 0 ? targets : ['.']

const files = roots.flatMap((t) => collectFiles(path.resolve(t)))
let migratedCount = 0
let skippedErrors = 0

for (const file of files) {
  const original = readFileSync(file, 'utf8')
  if (!original.includes('react-hook-form')) continue
  try {
    const result = migrateSource(original, { filename: file, verify: true })
    if (!result.changed) continue
    migratedCount += 1
    const rel = path.relative(process.cwd(), file)
    const summary = Object.entries(result.stats)
      .filter(([, count]) => count > 0)
      .map(([k, count]) => `${count} ${k}`)
      .join(', ')
    if (write) {
      writeFileSync(file, result.code, 'utf8')
      console.log(`updated  ${rel} (${summary})`)
    } else {
      console.log(`would update  ${rel} (${summary})`)
    }
  } catch (err) {
    skippedErrors += 1
    const rel = path.relative(process.cwd(), file)
    console.error(`skipped  ${rel}: ${err instanceof Error ? err.message : String(err)}`)
  }
}

console.log(
  `\n${write ? 'Migrated' : 'Dry-run:'} ${migratedCount} file(s)${
    skippedErrors ? `, ${skippedErrors} skipped due to errors` : ''
  }.${!write && migratedCount > 0 ? ' Re-run with --write to apply.' : ''}`,
)
