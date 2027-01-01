/**
 * Copyright (C) 2025 Robert Lindley
 *
 * This file is part of the project and is licensed under the GNU General Public License v3.0.
 * You may redistribute it and/or modify it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY;
 * without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 * See the GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const WINDOWS_PLATFORM = 'win32';
const COMMAND_TIMEOUT_MS = 30_000;
const MAX_BUNDLE_LINES = 5;
const BUNDLES = ['dist/cli.cjs', 'dist/index.cjs', 'dist/index.mjs'];
const EXPECTED_FILES = ['LICENSE', 'README.md', ...BUNDLES, 'dist/index.d.ts', 'package.json'].sort();
const NPM_ARGUMENTS = ['pack', '--dry-run', '--json', '--ignore-scripts'];

/**
 * Lists the files that npm would publish.
 * @returns Sorted package paths.
 */
function listPackedFiles() {
  const [command, prefix] =
    process.platform === WINDOWS_PLATFORM
      ? [process.env['ComSpec'] ?? 'cmd.exe', ['/d', '/s', '/c', 'npm']]
      : ['npm', []];
  const output = execFileSync(command, [...prefix, ...NPM_ARGUMENTS], {
    encoding: 'utf8',
    timeout: COMMAND_TIMEOUT_MS,
  });
  const [result] = JSON.parse(output);
  return result.files.map(/** Selects one packed path. */ (file) => file.path).sort();
}

/**
 * Rejects a bundle that is not minified or that refers to a source map.
 * @param path - Bundle path relative to the repository root.
 */
function checkBundle(path) {
  const text = readFileSync(path, 'utf8');
  assert.ok(text.trimEnd().split('\n').length <= MAX_BUNDLE_LINES, `${path} is not minified`);
  assert.ok(!text.includes('sourceMappingURL'), `${path} refers to a source map`);
}

assert.deepEqual(listPackedFiles(), EXPECTED_FILES);
BUNDLES.forEach(checkBundle);
process.stdout.write(`Package contains only the ${String(EXPECTED_FILES.length)} expected files\n`);
