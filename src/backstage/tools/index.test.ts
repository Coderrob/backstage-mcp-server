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

import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { BackstageToolName } from '../../shared/constants/backstage-catalog.js';
import { backstageCatalogTools } from './index.js';

/**
 * Lists schemas that do not explain themselves to callers.
 * @param schema - Object schema published by a tool.
 * @returns Paths of the object and its properties that have no description.
 */
function findUndescribed(schema: Readonly<z.ZodObject>): string[] {
  const entries: [string, unknown][] = [['(object)', schema], ...Object.entries(schema.shape)];
  return entries
    .filter(([, value]) => !(value instanceof z.ZodType && /\S/.test(value.description ?? '')))
    .map(([path]) => path);
}

describe('Backstage Catalog tool registry', () => {
  it.each(backstageCatalogTools)(
    'should describe every schema and property of $name',
    ({ inputSchema, outputSchema }) => {
      if (!outputSchema) throw new Error('Missing output schema');
      expect(findUndescribed(inputSchema)).toEqual([]);
      expect(findUndescribed(outputSchema)).toEqual([]);
    }
  );

  it.each(backstageCatalogTools)('should reject unknown input fields for $name', ({ inputSchema }) => {
    const issues = inputSchema.safeParse({ unexpected: true }).error?.issues ?? [];
    expect(issues).toContainEqual(expect.objectContaining({ code: 'unrecognized_keys' }));
  });

  it('should exports all tools once in deterministic name order', () => {
    const names = backstageCatalogTools.map(({ name }) => name);
    expect(names).toHaveLength(Object.values(BackstageToolName).length);
    expect(names).toEqual(Object.values(BackstageToolName));
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(names.toSorted());
    expect(Object.isFrozen(backstageCatalogTools)).toBe(true);
  });
});
