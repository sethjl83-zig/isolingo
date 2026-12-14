import { register } from 'node:module'
import { pathToFileURL } from 'node:url'

register('./nodeResolveHook.mjs', import.meta.url)
