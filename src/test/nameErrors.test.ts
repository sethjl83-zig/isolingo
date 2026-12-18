/**
 * A missing name or module is a crash. This fails the run when tsc reports one.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const script = path.join(root, 'scripts', 'check-name-errors.mjs');
const result = spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8' });
const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
assert.equal(result.status, 0, output);
assert.match(output, /no missing-name errors/);
