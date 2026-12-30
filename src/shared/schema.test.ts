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

import {
  annotationLookupInputSchema,
  apiLookupInputSchema,
  catalogFilterSchema,
  consumerLookupInputSchema,
  domainInventoryInputSchema,
  domainLookupInputSchema,
  entityNameLookupInputSchema,
  entityRefSchema,
  fieldsSchema,
  findUsersInputSchema,
  groupHierarchyInputSchema,
  groupLookupInputSchema,
  orphanLookupInputSchema,
  ownerLookupInputSchema,
  providerLookupInputSchema,
  queryEntitiesInputSchema,
  successOutputSchema,
  systemLookupInputSchema,
  targetEntityInputSchema,
  userLookupInputSchema,
} from './schema.js';

/**
 * Lists the parts of a schema that do not explain themselves to callers.
 * @param schema - Schema exposed to an MCP caller.
 * @returns Paths of the schema and its properties that have no description.
 */
function findUndescribed(schema: Readonly<z.ZodType>): string[] {
  const properties: [string, unknown][] = schema instanceof z.ZodObject ? Object.entries(schema.shape) : [];
  const entries: [string, unknown][] = [['(schema)', schema], ...properties];
  return entries
    .filter(([, value]) => !(value instanceof z.ZodType && /\S/.test(value.description ?? '')))
    .map(([path]) => path);
}

describe('shared Backstage schemas', () => {
  it('should describes every exported object and nested property', () => {
    const schemas = [
      annotationLookupInputSchema,
      apiLookupInputSchema,
      catalogFilterSchema,
      consumerLookupInputSchema,
      domainInventoryInputSchema,
      domainLookupInputSchema,
      entityNameLookupInputSchema,
      entityRefSchema,
      fieldsSchema,
      findUsersInputSchema,
      groupHierarchyInputSchema,
      groupLookupInputSchema,
      orphanLookupInputSchema,
      ownerLookupInputSchema,
      providerLookupInputSchema,
      queryEntitiesInputSchema,
      successOutputSchema,
      systemLookupInputSchema,
      targetEntityInputSchema,
      userLookupInputSchema,
      entityRefSchema.options[1],
      findUsersInputSchema.shape.name,
      queryEntitiesInputSchema.shape.order.unwrap(),
      queryEntitiesInputSchema.shape.fullTextFilter.unwrap(),
      queryEntitiesInputSchema.shape.orderFields.unwrap().options[0],
    ];
    expect(schemas.flatMap(findUndescribed)).toEqual([]);
  });

  it('should keep generic kind inputs open to custom Catalog kinds', () => {
    expect(entityRefSchema.safeParse({ kind: 'CustomKind', namespace: 'default', name: 'item' }).success).toBe(true);
    expect(entityNameLookupInputSchema.safeParse({ name: 'item', kind: 'CustomKind' }).success).toBe(true);
    expect(queryEntitiesInputSchema.safeParse({ filter: { kind: 'CustomKind' } }).success).toBe(true);
  });

  it('should requires a nonempty Catalog filter record', () => {
    expect(catalogFilterSchema.safeParse({}).success).toBe(false);
    expect(catalogFilterSchema.safeParse({ kind: 'Component' }).success).toBe(true);
  });
});
