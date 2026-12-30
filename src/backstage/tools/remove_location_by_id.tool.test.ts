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
import { removeLocationByIdTool } from './remove_location_by_id.tool.js';

const INPUT = { locationId: 'location-1' };

describe('remove_location_by_id tool', () => {
  it('should declare a valid typed MCP contract', () => {
    expect(removeLocationByIdTool).toMatchObject({ kind: 'tool', name: 'remove_location_by_id' });
    expect(removeLocationByIdTool.inputSchema.safeParse({ locationId: 'location-1' }).success).toBe(true);
    expect(removeLocationByIdTool.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true });
  });

  it('should send the matching Catalog request and return its result', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(new Response(null, { status: 204 }));
    const catalogClient = new BackstageCatalogApi({
      baseUrl: 'http://localhost:7007',
      auth: { type: AuthType.BEARER, token: 'test-token' },
      fetch: fetcher,
    });
    const connection = await connectTestClient(createBackstageServer({ catalogClient, logger: noopLogger }));
    try {
      const result = await connection.client.callTool({ name: removeLocationByIdTool.name, arguments: INPUT });
      expect(result.isError).not.toBe(true);
      expect(result.structuredContent).toEqual({ status: 'success' });
      expect(fetcher).toHaveBeenCalledOnce();
      const request = fetcher.mock.calls[0]?.[0];
      if (!(request instanceof Request)) throw new Error('Expected a Catalog request');
      expect(request.method).toBe('DELETE');
      expect(request.url).toBe('http://localhost:7007/api/catalog/locations/location-1');
      expect(request.headers.get('authorization')).toBe('Bearer test-token');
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
      expect(await connection.client.callTool({ name: removeLocationByIdTool.name, arguments: INPUT })).toMatchObject({
        isError: true,
        structuredContent: { error: { code: McpErrorCode.INSUFFICIENT_PERMISSIONS } },
      });
    } finally {
      await connection.close();
    }
  });
});
