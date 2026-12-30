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
import { removeEntityByUidTool } from './remove_entity_by_uid.tool.js';

const INPUT = { uid: '123e4567-e89b-12d3-a456-426614174000' };

describe('remove_entity_by_uid tool', () => {
  it('should declare a valid typed MCP contract', () => {
    expect(removeEntityByUidTool).toMatchObject({ kind: 'tool', name: 'remove_entity_by_uid' });
    expect(removeEntityByUidTool.inputSchema.safeParse({ uid: '123e4567-e89b-12d3-a456-426614174000' }).success).toBe(
      true
    );
    const { inputSchema } = removeEntityByUidTool;
    expect(inputSchema.safeParse({ uid: '00000000-0000-0000-0000-0000000000a1' }).success).toBe(true);
    expect(inputSchema.safeParse({ uid: 'service-a' }).success).toBe(false);
    expect(removeEntityByUidTool.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true });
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
      const result = await connection.client.callTool({ name: removeEntityByUidTool.name, arguments: INPUT });
      expect(result.isError).not.toBe(true);
      expect(result.structuredContent).toEqual({ status: 'success' });
      expect(fetcher).toHaveBeenCalledOnce();
      const request = fetcher.mock.calls[0]?.[0];
      if (!(request instanceof Request)) throw new Error('Expected a Catalog request');
      expect(request.method).toBe('DELETE');
      expect(request.url).toBe(
        'http://localhost:7007/api/catalog/entities/by-uid/123e4567-e89b-12d3-a456-426614174000'
      );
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
      expect(await connection.client.callTool({ name: removeEntityByUidTool.name, arguments: INPUT })).toMatchObject({
        isError: true,
        structuredContent: { error: { code: McpErrorCode.INSUFFICIENT_PERMISSIONS } },
      });
    } finally {
      await connection.close();
    }
  });
});
