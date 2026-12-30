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
import { addLocationTool } from './add_location.tool.js';

const TARGET = 'https://example.test/catalog-info.yaml';
const INPUT = { target: TARGET, dryRun: true, onConflict: 'refresh' };

describe('add_location tool', () => {
  it('should declare a valid typed MCP contract', () => {
    expect(addLocationTool).toMatchObject({ kind: 'tool', name: 'add_location' });
    expect(addLocationTool.inputSchema.safeParse({ target: TARGET }).success).toBe(true);
    expect(
      addLocationTool.inputSchema.safeParse({ target: 'https://example.test/a.yaml', dry_run: true }).success
    ).toBe(false);
    expect(addLocationTool.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: false });
  });

  it('should send the matching Catalog request and return its result', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          location: { id: 'location-1', type: 'url', target: TARGET },
          entities: [{ apiVersion: 'v1', kind: 'Component', metadata: { name: 'api' } }],
          exists: false,
        }),
        { status: 201 }
      )
    );
    const catalogClient = new BackstageCatalogApi({
      baseUrl: 'http://localhost:7007',
      auth: { type: AuthType.BEARER, token: 'test-token' },
      fetch: fetcher,
    });
    const connection = await connectTestClient(createBackstageServer({ catalogClient, logger: noopLogger }));
    try {
      const result = await connection.client.callTool({ name: addLocationTool.name, arguments: INPUT });
      expect(result.isError).not.toBe(true);
      expect(result.structuredContent).toEqual({
        status: 'success',
        data: {
          location: { id: 'location-1', type: 'url', target: TARGET },
          entities: [{ apiVersion: 'v1', kind: 'Component', metadata: { name: 'api' } }],
          exists: false,
        },
      });
      expect(fetcher).toHaveBeenCalledOnce();
      const request = fetcher.mock.calls[0]?.[0];
      if (!(request instanceof Request)) throw new Error('Expected a Catalog request');
      expect(request.method).toBe('POST');
      expect(request.url).toBe('http://localhost:7007/api/catalog/locations?dryRun=true&onConflict=refresh');
      expect(request.headers.get('authorization')).toBe('Bearer test-token');
      expect(await request.json()).toEqual({ type: 'url', target: TARGET });
    } finally {
      await connection.close();
    }
  });

  it('should map Catalog rejection to a typed MCP error', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(new Response('{}', { status: 409 }));
    const catalogClient = new BackstageCatalogApi({
      baseUrl: 'http://localhost:7007',
      auth: { type: AuthType.BEARER, token: 'test-token' },
      fetch: fetcher,
    });
    const connection = await connectTestClient(createBackstageServer({ catalogClient, logger: noopLogger }));
    try {
      expect(await connection.client.callTool({ name: addLocationTool.name, arguments: INPUT })).toMatchObject({
        isError: true,
        structuredContent: { error: { code: McpErrorCode.CONFLICT } },
      });
    } finally {
      await connection.close();
    }
  });
});
