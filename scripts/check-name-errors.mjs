/**
 * Fails when TypeScript reports a missing name, export, or module.
 * Those are crashes: the file does not run.
 */
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const result = spawnSync('npx', ['tsc', '--noEmit', '--pretty', 'false'], {
  cwd: root,
  encoding: 'utf8',
  shell: true,
})
const output = `${result.stdout ?? ''}${result.stderr ?? ''}`
const bad = output
  .split(/\r?\n/)
  .filter(line => /error TS(2304|2552|2305|2307|2724)\b/.test(line))

if (bad.length > 0) {
  console.error(bad.join('\n'))
  process.exit(1)
}

if (result.error) {
  console.error(result.error.message)
  process.exit(1)
}

console.log('no missing-name errors')
