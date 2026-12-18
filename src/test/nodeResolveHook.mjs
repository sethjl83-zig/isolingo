import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(import.meta.dirname, '../..')

function withJsonType(resolved) {
  if (!resolved?.url?.endsWith('.json')) return resolved
  return {
    ...resolved,
    importAttributes: { type: 'json', ...resolved.importAttributes },
  }
}

export async function resolve(specifier, context, nextResolve) {
  let spec = specifier
  if (spec.startsWith('@/')) {
    spec = pathToFileURL(path.join(root, spec.slice(2))).href
  }
  try {
    return withJsonType(await nextResolve(spec, context))
  } catch (error) {
    if (/\.(ts|tsx|js|mjs|cjs|json)$/.test(spec)) throw error
    try {
      return withJsonType(await nextResolve(`${spec}.ts`, context))
    } catch {
      try {
        return withJsonType(await nextResolve(`${spec}.tsx`, context))
      } catch {
        try {
          return withJsonType(await nextResolve(`${spec}/index.ts`, context))
        } catch {
          return withJsonType(await nextResolve(`${spec}/index.tsx`, context))
        }
      }
    }
  }
}
