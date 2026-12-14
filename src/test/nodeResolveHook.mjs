import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(import.meta.dirname, '../..')

export async function resolve(specifier, context, nextResolve) {
  let spec = specifier
  if (spec.startsWith('@/')) {
    spec = pathToFileURL(path.join(root, spec.slice(2))).href
  }
  try {
    return await nextResolve(spec, context)
  } catch (error) {
    if (/\.(ts|tsx|js|mjs|cjs|json)$/.test(spec)) throw error
    return nextResolve(`${spec}.ts`, context)
  }
}
