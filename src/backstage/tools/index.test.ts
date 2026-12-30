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
 * Checks that every property of a tool schema explains itself to callers.
 * @param shape - Properties of the schema.
 */
function expectPropertyDescriptions(shape: Readonly<Record<string, unknown>>): void {
  for (const property of Object.values(shape)) {
    if (!(property instanceof z.ZodType)) throw new Error('Expected a Zod schema');
    expect(property.description).toMatch(/\S/);
  }
}

describe('Backstage Catalog tool registry', () => {
  it('should describes every registered tool schema and input property', () => {
    for (const tool of backstageCatalogTools) {
      if (!tool.outputSchema) throw new Error(`Missing output schema for ${tool.name}`);
      expect(tool.inputSchema.description).toMatch(/\S/);
      expect(tool.outputSchema.description).toMatch(/\S/);
      expectPropertyDescriptions(tool.inputSchema.shape);
      expectPropertyDescriptions(tool.outputSchema.shape);
    }
  });

  it('should reject unknown input fields for every tool', () => {
    for (const tool of backstageCatalogTools) {
      const issues = tool.inputSchema.safeParse({ unexpected: true }).error?.issues ?? [];
      expect(issues, tool.name).toContainEqual(expect.objectContaining({ code: 'unrecognized_keys' }));
    }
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
