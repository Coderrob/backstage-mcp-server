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

// Literal values, so that a changed limit or hint must also be changed here.
const READ_HINTS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const WRITE_POLICY = {
  timeoutMs: 30_000,
  rateLimit: { maxRequests: 50, windowMs: 60_000 },
  invalidates: ['catalog'],
};
const READ = { annotations: READ_HINTS, policy: { timeoutMs: 30_000, cache: { ttlMs: 120_000, tags: ['catalog'] } } };
const UNCACHED_READ = { annotations: READ_HINTS, policy: { timeoutMs: 30_000 } };
const WRITE = {
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  policy: WRITE_POLICY,
};
const REMOVAL = {
  annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
  policy: WRITE_POLICY,
};
const EXPECTED_BEHAVIOR = {
  add_location: WRITE,
  find_entities_by_name: READ,
  find_users_by_name: READ,
  get_apis_by_consumer: READ,
  get_apis_by_provider: READ,
  get_child_groups_by_group: READ,
  get_consumers_by_api: READ,
  get_dependencies_by_entity: READ,
  get_dependents_by_entity: READ,
  get_entities: READ,
  get_entities_by_annotation: READ,
  get_entities_by_domain: READ,
  get_entities_by_owner: READ,
  get_entities_by_query: READ,
  get_entities_by_refs: READ,
  get_entities_by_system: READ,
  get_entity_ancestors: READ,
  get_entity_by_ref: READ,
  get_entity_facets: READ,
  get_groups_by_user: READ,
  get_location_by_entity: READ,
  get_location_by_ref: READ,
  get_orphaned_entities: READ,
  get_owners_by_entity: READ,
  get_providers_by_api: READ,
  get_subdomains_by_domain: READ,
  get_systems_by_domain: READ,
  get_users_by_group: READ,
  refresh_entity: WRITE,
  remove_entity_by_uid: REMOVAL,
  remove_location_by_id: REMOVAL,
  validate_entity: UNCACHED_READ,
};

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

  it('should give each tool the hints and policy of its kind', () => {
    const actual = backstageCatalogTools.map(({ name, annotations, policy }) => [name, { annotations, policy }]);
    expect(Object.fromEntries(actual)).toEqual(EXPECTED_BEHAVIOR);
  });

  it('should export all tools once in deterministic name order', () => {
    const names = backstageCatalogTools.map(({ name }) => name);
    expect(names).toHaveLength(Object.values(BackstageToolName).length);
    expect(names).toEqual(Object.values(BackstageToolName));
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(names.toSorted());
    expect(Object.isFrozen(backstageCatalogTools)).toBe(true);
  });
});
