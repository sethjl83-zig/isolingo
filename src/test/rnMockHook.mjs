/**
 * Lets the route smoke test import screens without React Native, Expo, or Metro.
 * .tsx is transpiled here. Image requires become a number. Native packages
 * export a stand-in for every name the importer asks for.
 */
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const modules = new Map()

const specialSource = `
export function node(props) {
  return null
}
node.font = {}
const size = { width: 390, height: 844, scale: 3, fontScale: 1 }
const subscription = { remove() {} }
export const StyleSheet = {
  create: (styles) => styles,
  absoluteFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  absoluteFillObject: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  hairlineWidth: 1,
  flatten: (style) => style,
}
export const Platform = {
  OS: 'ios',
  Version: 18,
  select: (options) => (options && (options.ios ?? options.default)),
  isPad: false,
}
export const Dimensions = {
  get: () => size,
  addEventListener: () => subscription,
}
export const Keyboard = {
  addListener: () => subscription,
  dismiss() {},
  isVisible: () => false,
  metrics: () => null,
}
export const AppState = { currentState: 'active', addEventListener: () => subscription }
export const Appearance = {
  setColorScheme() {},
  getColorScheme: () => 'light',
  addChangeListener: () => subscription,
}
export const BackHandler = { addEventListener: () => subscription, exitApp() {} }
export class Value {
  constructor(value) { this.value = value }
  setValue(next) { this.value = next }
  interpolate() { return this }
  stop() {}
}
export const Animated = {
  Value,
  View: node,
  Text: node,
  timing: () => ({ start(done) { if (typeof done === 'function') done() } }),
  spring: () => ({ start(done) { if (typeof done === 'function') done() } }),
  createAnimatedComponent: (component) => component,
}
export const Easing = { linear: (t) => t, bezier: () => ((t) => t), inOut: (e) => e, cubic: (t) => t }
export const PixelRatio = { get: () => 3, getFontScale: () => 1, roundToNearestPixel: (n) => n }
export const AccessibilityInfo = {
  isReduceMotionEnabled: async () => false,
  addEventListener: () => subscription,
}
export const useWindowDimensions = () => size
export const useColorScheme = () => 'light'
export const useSafeAreaInsets = () => ({ top: 0, right: 0, bottom: 0, left: 0 })
export const initialWindowMetrics = { insets: { top: 0, right: 0, bottom: 0, left: 0 }, frame: size }
export const Constants = { expoConfig: { version: '1.0.0' }, nativeAppVersion: '1.0.0' }
export const Clipboard = { setString() {} }
export default node
`

export async function resolve(specifier, context, nextResolve) {
  if (isNative(specifier)) {
    const key = `${context.parentURL ?? ''}::${specifier}`
    if (!modules.has(key)) modules.set(key, renderNative(context.parentURL, specifier))
    return { url: `mock:native:${encodeURIComponent(key)}`, shortCircuit: true }
  }
  if (/\.(png|jpe?g|gif|webp|svg)(\?.*)?$/.test(specifier)) {
    return { url: 'mock:asset', shortCircuit: true }
  }
  return nextResolve(specifier, context)
}

export async function load(url, context, nextLoad) {
  if (url.startsWith('mock:native:')) {
    const key = decodeURIComponent(url.slice('mock:native:'.length))
    return { format: 'module', source: modules.get(key) ?? 'export default function node() { return null }\n', shortCircuit: true }
  }
  if (url === 'mock:asset') {
    return { format: 'module', source: 'export default 1\n', shortCircuit: true }
  }
  if (url.startsWith('file:') && url.split('?')[0].endsWith('.tsx')) {
    const filename = fileURLToPath(url.split('?')[0])
    const source = rewriteAssets(fs.readFileSync(filename, 'utf8'))
    const compiled = ts.transpileModule(source, {
      fileName: filename,
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText
    return { format: 'module', source: compiled, shortCircuit: true }
  }
  const loaded = await nextLoad(url, context)
  const source = sourceText(loaded.source)
  if (source == null || !source.includes('require(')) return loaded
  return { ...loaded, source: rewriteAssets(source) }
}

const reserved = new Set([
  'node', 'StyleSheet', 'Platform', 'Dimensions', 'Keyboard', 'AppState', 'Appearance',
  'BackHandler', 'Value', 'Animated', 'Easing', 'PixelRatio', 'AccessibilityInfo',
  'useWindowDimensions', 'useColorScheme', 'useSafeAreaInsets', 'initialWindowMetrics',
  'Constants', 'Clipboard', 'default',
])

function renderNative(parentUrl, specifier) {
  const names = importedNames(parentUrl, specifier)
  const lines = [specialSource]
  for (const name of names) {
    if (reserved.has(name)) continue
    if (/Async$/.test(name)) {
      lines.push(`export async function ${name}() {}`)
      continue
    }
    lines.push(`export const ${name} = new Proxy(node, {`)
    lines.push(`  get(target, prop) {`)
    lines.push(`    if (prop === 'font') return {}`)
    lines.push(`    if (prop === 'glyphMap') return new Proxy({}, { get: () => true })`)
    lines.push(`    if (prop === 'OS') return 'ios'`)
    lines.push(`    if (prop === 'create') return (styles) => styles`)
    lines.push(`    if (prop === 'absoluteFill' || prop === 'absoluteFillObject') return { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }`)
    lines.push(`    if (prop === 'hairlineWidth') return 1`)
    lines.push(`    if (prop === 'Value') return Value`)
    lines.push(`    if (typeof prop === 'symbol') return target[prop]`)
    lines.push(`    return target`)
    lines.push(`  },`)
    lines.push(`  apply: () => node,`)
    lines.push(`})`)
  }
  return lines.join('\n')
}

function importedNames(parentUrl, specifier) {
  const names = new Set()
  if (!parentUrl || !parentUrl.startsWith('file:')) return names
  let source = ''
  try {
    source = fs.readFileSync(fileURLToPath(parentUrl.split('?')[0]), 'utf8')
  } catch {
    return names
  }
  const escaped = specifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const from = new RegExp(`from\\s+['"]${escaped}['"]`, 'g')
  for (const match of source.matchAll(from)) {
    const before = source.slice(Math.max(0, match.index - 2500), match.index)
    const statement = before.slice(before.lastIndexOf('import'))
    const star = statement.match(/import\s+\*\s+as\s+(\w+)/)
    if (star) {
      names.add(star[1])
      for (const use of source.matchAll(new RegExp(`\\b${star[1]}\\.([A-Za-z_$][\\w$]*)`, 'g'))) {
        names.add(use[1])
      }
    }
    const brace = statement.match(/\{([^}]*)\}/)
    if (brace) {
      for (const part of brace[1].split(',')) {
        const piece = part.trim().replace(/^type\s+/, '')
        if (!piece) continue
        const local = piece.split(/\s+as\s+/).pop().trim()
        if (/^[A-Za-z_$][\w$]*$/.test(local)) names.add(local)
      }
    }
    const def = statement.match(/import\s+(\w+)\s*(?:,|from)/)
    if (def && def[1] !== 'type') names.add(def[1])
  }
  return names
}

function isNative(specifier) {
  return (
    specifier === 'react-native' ||
    specifier.startsWith('react-native/') ||
    specifier === 'expo-router' ||
    specifier.startsWith('expo-router/') ||
    specifier.startsWith('expo-') ||
    specifier.startsWith('@expo/') ||
    specifier.startsWith('@expo-google-fonts/') ||
    specifier.startsWith('@react-native') ||
    specifier.startsWith('@react-navigation/') ||
    specifier.startsWith('react-native-')
  )
}

function rewriteAssets(source) {
  return source.replace(
    /require\(\s*(['"])([^'"]+\.(?:png|jpe?g|gif|webp|svg|wav|mp3|m4a))\1\s*\)/g,
    '1',
  )
}

function sourceText(source) {
  if (typeof source === 'string') return source
  if (source instanceof Uint8Array) return new TextDecoder().decode(source)
  return null
}
