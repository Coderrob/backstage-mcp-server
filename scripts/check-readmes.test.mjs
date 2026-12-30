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
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

import { findReadmeProblems } from './check-readmes.mjs';

const VALID = {
  'README.md': '# Root\n\n[Source](src/README.md#source-map)\n',
  'src/README.md': '# Source map\n\n| File | Role |\n| --- | --- |\n| `main.ts` | Start |\n| `get_item` | Tool |\n',
  'src/main.ts': '',
  'src/main.test.ts': '',
  'src/get_item.tool.ts': '',
  'docs/README.md': '# Docs\n\n[Guide](guide.md)\n',
  'docs/guide.md': '# Guide\n',
};

/**
 * Checks a temporary repository.
 * @param changes - Files that differ from the valid repository.
 * @returns Problems found.
 */
async function check(changes) {
  const root = await mkdtemp(join(tmpdir(), 'readmes-'));
  try {
    for (const [file, text] of Object.entries({ ...VALID, ...changes })) {
      await mkdir(dirname(join(root, file)), { recursive: true });
      await writeFile(join(root, file), text);
    }
    return await findReadmeProblems(root);
  } finally {
    await rm(root, { recursive: true });
  }
}

test('should accept complete READMEs and valid links', async () => {
  assert.deepEqual(await check({}), []);
});

test('should require a README in each folder', async () => {
  assert.deepEqual(await check({ 'src/data/values.json': '{}' }), ['src/data: add a README.md']);
});

test('should require a table entry or link instead of a mention', async () => {
  const mention = '# Source map\n\nSee `main.ts`.\n\n| File | Role |\n| --- | --- |\n| `get_item` | Not `main.ts` |\n';
  assert.deepEqual(await check({ 'src/README.md': mention, 'docs/new.md': '# New\n' }), [
    'docs/README.md: list new.md',
    'src/README.md: list main.ts',
  ]);
});

test('should reject entries for files that do not exist', async () => {
  const stale = `${VALID['src/README.md']}| \`old.ts\` | Gone |\n| \`old_item\` | Gone |\n`;
  assert.deepEqual(await check({ 'src/README.md': stale }), [
    'src/README.md: remove old.ts, which does not exist',
    'src/README.md: remove old_item.tool.ts, which does not exist',
  ]);
});

test('should reject broken files and anchors but ignore examples', async () => {
  const links = '# Guide\n\n[a](gone.md) [b](#guide) [c](#gone) [d](README.md#gone)\n\n```md\n[e](gone.md)\n```\n';
  assert.deepEqual(await check({ 'docs/guide.md': links }), [
    'docs/guide.md: fix the link to #gone',
    'docs/guide.md: fix the link to README.md#gone',
    'docs/guide.md: fix the link to gone.md',
  ]);
});
