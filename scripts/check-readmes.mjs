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
import { existsSync } from 'node:fs';
import { glob, readFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

const README = 'README.md';
const EXAMPLE_FENCE = /^```[\s\S]*?^```/gm;
const RELATIVE_LINK = /\]\((?!https?:|#)([^)#\s]+)[^)]*\)/g;
const SOURCE_FILES = ['src/**/*.ts', 'scripts/*.{mjs,sh,bash}', '.github/workflows/*.yml'];
const DOCUMENTED_FILES = [...SOURCE_FILES, 'docs/**/*.md', '.agents/skills/*/SKILL.md'];
const TEST_FILE = /\.test\.(?:mjs|ts)$/;
const TOOL_SUFFIX = /\.tool\.ts$/;
const SKILL_FILE = 'SKILL.md';

/**
 * Lists files that match any pattern.
 * @param patterns - Glob patterns relative to the repository root.
 * @returns Matching paths.
 */
function listFiles(patterns) {
  return Array.fromAsync(glob(patterns));
}

/**
 * Selects the folder whose README must cover a file.
 * @param file - Documented file.
 * @returns The folder, which for a skill is the folder that holds all skills.
 */
function owningFolder(file) {
  return basename(file) === SKILL_FILE ? dirname(dirname(file)) : dirname(file);
}

/**
 * Finds a file that its folder's README does not name.
 * @param file - Source file.
 * @returns The path when the README does not name the file, or the tool that it defines.
 */
async function findUnlisted(file) {
  const readme = await readFile(join(dirname(file), README), 'utf8');
  const name = basename(file).replace(TOOL_SUFFIX, '');
  return readme.includes(`\`${name}\``) ? [] : [file];
}

/**
 * Finds links to files that do not exist.
 * @param file - Markdown file.
 * @returns One description per broken link.
 */
async function findBrokenLinks(file) {
  const text = (await readFile(file, 'utf8')).replace(EXAMPLE_FENCE, '');
  return Array.from(text.matchAll(RELATIVE_LINK), /** Selects the link target. */ ([, target]) => target)
    .filter(/** Selects targets that do not exist. */ (target) => !existsSync(join(dirname(file), target)))
    .map(/** Names the file and its broken target. */ (target) => `${file} -> ${target}`);
}

const documentedFiles = await listFiles(DOCUMENTED_FILES);
const folders = new Set(documentedFiles.map(owningFolder));
const missing = Array.from(folders).filter(
  /** Selects folders without a README. */ (folder) => !existsSync(join(folder, README))
);
assert.deepEqual(missing, [], 'Add a README.md to each folder');

const sources = (await listFiles(SOURCE_FILES)).filter(
  /** Leaves out tests, which sit beside the module they cover. */ (file) => !TEST_FILE.test(file)
);
const unlisted = await Promise.all(sources.map(findUnlisted));
assert.deepEqual(unlisted.flat(), [], 'Name each file in the README of its folder');

const markdown = await listFiles([
  '*.md',
  'src/**/*.md',
  'scripts/*.md',
  'docs/**/*.md',
  '.agents/**/*.md',
  '.github/**/*.md',
]);
const broken = await Promise.all(markdown.map(findBrokenLinks));
assert.deepEqual(broken.flat(), [], 'Fix broken links');
process.stdout.write('Folder READMEs and links are valid\n');
