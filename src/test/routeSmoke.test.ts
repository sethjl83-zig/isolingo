/**
 * Imports every route module. A module-level ReferenceError, including a name
 * that is only re-exported, fails this test before it can reach a build.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

register(pathToFileURL(path.join(here, 'rnMockHook.mjs')).href);

function routeFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...routeFiles(full));
    else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) found.push(full);
  }
  return found;
}

function importedNames(source: string): Set<string> {
  const names = new Set<string>();
  const pattern = /import\s+(?:type\s+)?(?:(\w+)\s*,\s*)?(?:\{([^}]+)\}|(\w+))\s+from/g;
  for (const match of source.matchAll(pattern)) {
    if (match[1]) names.add(match[1]);
    if (match[3]) names.add(match[3]);
    for (const part of (match[2] ?? '').split(',')) {
      const piece = part.trim();
      if (!piece || piece.startsWith('type ')) continue;
      const local = piece.split(/\s+as\s+/).pop()?.trim();
      if (local) names.add(local);
    }
  }
  return names;
}

function unboundReexports(file: string): string[] {
  const source = fs.readFileSync(file, 'utf8');
  const imported = importedNames(source);
  const problems: string[] = [];
  const pattern = /export\s*\{([^}]+)\}\s*from\s*['"][^'"]+['"]/g;
  for (const match of source.matchAll(pattern)) {
    const line = match[0];
    for (const part of match[1].split(',')) {
      const piece = part.trim();
      if (!piece || piece.startsWith('type ')) continue;
      const exported = piece.split(/\s+as\s+/)[0].trim();
      if (!exported || imported.has(exported)) continue;
      const body = source.replace(line, '');
      if (new RegExp(`\\b${exported}\\b`).test(body)) problems.push(`${path.relative(root, file)}: ${exported}`);
    }
  }
  return problems;
}

const sourceFiles = routeFiles(path.join(root, 'src')).concat(routeFiles(path.join(root, 'app')));
const unbound = sourceFiles.flatMap(unboundReexports);
assert.deepEqual(unbound, [], `a file uses a name it only re-exports:\n${unbound.join('\n')}`);

const routes = routeFiles(path.join(root, 'app'));
assert.ok(routes.length > 0, 'expected route modules under app/');

const failures: string[] = [];
for (const file of routes) {
  try {
    await import(pathToFileURL(file).href);
  } catch (error) {
    const message = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error);
    failures.push(`${path.relative(root, file)}: ${message}`);
  }
}
assert.deepEqual(failures, [], `route import failed:\n${failures.join('\n')}`);
console.log(`imported ${routes.length} route modules`);
