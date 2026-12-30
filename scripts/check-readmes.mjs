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
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const README = 'README.md';
const TOOL_SUFFIX = '.tool.ts';
const LISTED_FILES = ['src/**/*.*', 'scripts/**/*.*', '.github/workflows/*.*', 'docs/**/*.*', '.agents/skills/**/*.*'];
const MARKDOWN = ['*.md', 'src/**/*.md', 'scripts/**/*.md', 'docs/**/*.md', '.agents/**/*.md', '.github/**/*.md'];
const UNLISTED = /(?:\.test\.\w+|\.bats|README\.md|AGENTS\.md)$/;
const EXAMPLE_FENCE = /^```[\s\S]*?^```/gm;
const LINK = /\]\((?!https?:|mailto:)([^)\s]+)\)/g;
const FIRST_CELL = /^\| *([^|]+?) *\|/gm;
const CODE = /(?<!\[)`([^`]+)`/g;
const FILE_NAME = /^[\w-][\w.-]*\.(?:ts|mjs|sh|bash|yml|yaml|svg|png|json)$/;
const TOOL_NAME = /^[a-z]+(?:_[a-z]+)+$/;
const HEADING = /^#+ +(.+)$/gm;

/**
 * Selects the first capture of every match.
 * @param text - Text to search.
 * @param pattern - Global pattern with one capture.
 * @returns Captured values.
 */
function captures(text, pattern) {
  return Array.from(text.matchAll(pattern), /** Selects the captured value. */ (match) => match[1]);
}

/**
 * Lists files that match any pattern, with forward slashes on every platform.
 * @param root - Repository root.
 * @param patterns - Glob patterns.
 * @returns Paths relative to the root.
 */
async function listFiles(root, patterns) {
  const files = await Array.fromAsync(glob(patterns, { cwd: root }));
  return files.map(/** Uses one path separator. */ (file) => file.replaceAll('\\', '/'));
}

/**
 * Selects the folder whose README covers a file.
 * @param file - File path.
 * @returns The folder, which for skills is the one that holds them all.
 */
function owningFolder(file) {
  return file.startsWith('.agents/skills/') ? '.agents/skills' : dirname(file);
}

/**
 * Reads the files that a README lists: names in the first column of its tables, and link targets.
 * @param text - README text.
 * @returns File names in tables, and link targets.
 */
function readListing(text) {
  const names = captures(text, FIRST_CELL).flatMap(/** Reads the names in one cell. */ (cell) => captures(cell, CODE));
  const tools = names.filter(/** Selects tool names. */ (name) => TOOL_NAME.test(name));
  const files = names.filter(/** Selects file names. */ (name) => FILE_NAME.test(name));
  return {
    files: [...files, ...tools.map(/** Names the file of a tool. */ (name) => `${name}${TOOL_SUFFIX}`)],
    links: captures(text, LINK),
  };
}

/**
 * Compares one README with the files that it must list.
 * @param root - Repository root.
 * @param folder - Folder that owns the files.
 * @param files - Files that the README must list.
 * @returns Problems found.
 */
async function checkListing(root, folder, files) {
  const path = `${folder}/${README}`;
  if (!existsSync(join(root, path))) return [`${folder}: add a ${README}`];
  const listing = readListing(await readFile(join(root, path), 'utf8'));
  const listed = new Set([...listing.files, ...listing.links]);
  const missing = files.filter(/** Selects unlisted files. */ (file) => !listed.has(file.slice(folder.length + 1)));
  const stale = listing.files.filter(
    /** Selects listed files that do not exist. */ (file) => !existsSync(join(root, folder, file))
  );
  return [
    ...missing.map(/** Describes an unlisted file. */ (file) => `${path}: list ${basename(file)}`),
    ...stale.map(/** Describes a stale entry. */ (file) => `${path}: remove ${file}, which does not exist`),
  ];
}

/**
 * Converts headings to the anchors that GitHub gives them.
 * @param text - Markdown text.
 * @returns Anchors in the document.
 */
function readAnchors(text) {
  return captures(text.replace(EXAMPLE_FENCE, ''), HEADING).map(
    /** Applies the GitHub anchor rules. */ (heading) =>
      heading
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s_-]/gu, '')
        .replaceAll(' ', '-')
  );
}

/**
 * Checks that a link leads to a file and, for Markdown, to a heading in it.
 * @param file - Absolute path of the document with the link.
 * @param target - Link target.
 * @returns Whether the target exists.
 */
async function isLinkValid(file, target) {
  const destination = new URL(target, pathToFileURL(file));
  if (!destination.hash || !existsSync(destination)) return existsSync(destination);
  const anchor = decodeURIComponent(destination.hash.slice(1));
  return readAnchors(await readFile(destination, 'utf8')).includes(anchor);
}

/**
 * Finds broken inline links in one document.
 * @param root - Repository root.
 * @param file - Markdown file.
 * @returns Problems found.
 */
async function checkLinks(root, file) {
  const text = (await readFile(join(root, file), 'utf8')).replace(EXAMPLE_FENCE, '');
  const problems = await Promise.all(
    captures(text, LINK).map(
      /** Describes a broken link. */ async (target) =>
        (await isLinkValid(join(root, file), target)) ? [] : [`${file}: fix the link to ${target}`]
    )
  );
  return problems.flat();
}

/**
 * Checks folder READMEs and the inline links of every document.
 * @param root - Repository root.
 * @returns Problems found, or an empty list.
 */
export async function findReadmeProblems(root) {
  const files = (await listFiles(root, LISTED_FILES)).filter(
    /** Leaves out tests and guides. */ (file) => !UNLISTED.test(file)
  );
  const folders = Object.entries(Object.groupBy(files, owningFolder));
  const documents = await listFiles(root, MARKDOWN);
  const problems = await Promise.all([
    ...folders.map(/** Checks one folder. */ ([folder, owned]) => checkListing(root, folder, owned)),
    ...documents.map(/** Checks one document. */ (file) => checkLinks(root, file)),
  ]);
  return problems.flat().toSorted();
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert.deepEqual(await findReadmeProblems(resolve(import.meta.dirname, '..')), [], 'Folder READMEs need changes');
  process.stdout.write('Folder READMEs and links are valid\n');
}
