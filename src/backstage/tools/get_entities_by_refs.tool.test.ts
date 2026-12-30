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

import { connectTestClient, McpErrorCode, noopLogger } from '@coderrob/mcp-kernel';
import { describe, expect, it, vi } from 'vitest';

import { createBackstageServer } from '../../server.js';
import { AuthType } from '../../shared/constants/backstage-catalog.js';
import { BackstageCatalogApi } from '../api/backstage-catalog-api.js';
import { getEntitiesByRefsTool } from './get_entities_by_refs.tool.js';

const INPUT = {
  entityRefs: ['component:default/api', { kind: 'Component', namespace: 'default', name: 'web' }],
  fields: ['metadata.name'],
};

describe('get_entities_by_refs tool', () => {
  it('should declare a valid typed MCP contract', () => {
    expect(getEntitiesByRefsTool).toMatchObject({ kind: 'tool', name: 'get_entities_by_refs' });
    expect(getEntitiesByRefsTool.inputSchema.safeParse({ entityRefs: ['component:default/api'] }).success).toBe(true);
    expect(getEntitiesByRefsTool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
  });

  it('should send the matching Catalog request and return its result', async () => {
    const fetcher = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ items: [{ apiVersion: 'v1', kind: 'Component', metadata: { name: 'api' } }, null] }),
          { status: 200 }
        )
      );
    const catalogClient = new BackstageCatalogApi({
      baseUrl: 'http://localhost:7007',
      auth: { type: AuthType.BEARER, token: 'test-token' },
      fetch: fetcher,
    });
    const connection = await connectTestClient(createBackstageServer({ catalogClient, logger: noopLogger }));
    try {
      const result = await connection.client.callTool({ name: getEntitiesByRefsTool.name, arguments: INPUT });
      expect(result.isError).not.toBe(true);
      expect(result.structuredContent).toEqual({
        status: 'success',
        data: { items: [{ apiVersion: 'v1', kind: 'Component', metadata: { name: 'api' } }, undefined] },
      });
      expect(fetcher).toHaveBeenCalledOnce();
      const request = fetcher.mock.calls[0]?.[0];
      if (!(request instanceof Request)) throw new Error('Expected a Catalog request');
      expect(request.method).toBe('POST');
      expect(request.url).toBe('http://localhost:7007/api/catalog/entities/by-refs');
      expect(request.headers.get('authorization')).toBe('Bearer test-token');
      expect(await request.json()).toEqual({
        entityRefs: ['component:default/api', 'Component:default/web'],
        fields: ['metadata.name'],
      });
    } finally {
      await connection.close();
    }
  });

  it('should map Catalog rejection to a typed MCP error', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(new Response('{}', { status: 403 }));
    const catalogClient = new BackstageCatalogApi({
      baseUrl: 'http://localhost:7007',
      auth: { type: AuthType.BEARER, token: 'test-token' },
      fetch: fetcher,
    });
    const connection = await connectTestClient(createBackstageServer({ catalogClient, logger: noopLogger }));
    try {
      expect(await connection.client.callTool({ name: getEntitiesByRefsTool.name, arguments: INPUT })).toMatchObject({
        isError: true,
        structuredContent: { error: { code: McpErrorCode.INSUFFICIENT_PERMISSIONS } },
      });
    } finally {
      await connection.close();
    }
  });
});
