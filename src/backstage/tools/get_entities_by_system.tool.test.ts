import { connectTestClient, McpErrorCode, noopLogger } from '@coderrob/mcp-kernel';
import { describe, expect, it, vi } from 'vitest';

import { createBackstageServer } from '../../server.js';
import { AuthType } from '../../shared/constants/backstage-catalog.js';
import { BackstageCatalogApi } from '../api/backstage-catalog-api.js';
import { getEntitiesBySystemTool } from './get_entities_by_system.tool.js';

const INPUT = { systemRef: 'system:default/smoke' };
const CASES = [
  {
    title: 'return direct children only',
    args: { systemRef: 'system:default/smoke' },
    pages: [[{ apiVersion: 'v1', kind: 'System', metadata: { name: 'checkout' } }]],
    queries: [{ limit: '500', filter: 'relations.partOf=system:default/smoke' }],
    data: [{ apiVersion: 'v1', kind: 'System', metadata: { name: 'checkout' } }],
  },
  {
    title: 'follow nested children',
    args: { systemRef: 'system:default/smoke', recursive: true },
    pages: [
      [{ apiVersion: 'v1', kind: 'System', metadata: { name: 'checkout' } }],
      [{ apiVersion: 'v1', kind: 'Component', metadata: { name: 'cart' } }],
      [],
    ],
    queries: [
      { limit: '500', filter: 'relations.partOf=system:default/smoke' },
      { limit: '500', filter: 'relations.partOf=system:default/checkout' },
      { limit: '500', filter: 'relations.partOf=component:default/cart' },
    ],
    data: [
      { apiVersion: 'v1', kind: 'System', metadata: { name: 'checkout' } },
      { apiVersion: 'v1', kind: 'Component', metadata: { name: 'cart' } },
    ],
  },
];

describe('get_entities_by_system tool', () => {
  it('should declare a valid read-only contract', () => {
    expect(getEntitiesBySystemTool).toMatchObject({ kind: 'tool', name: 'get_entities_by_system' });
    expect(getEntitiesBySystemTool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(getEntitiesBySystemTool.inputSchema.safeParse(INPUT).success).toBe(true);
    expect(getEntitiesBySystemTool.inputSchema.safeParse({ ...INPUT, unexpected: true }).success).toBe(false);
  });

  it.each(CASES)('should $title', async ({ args, pages, queries, data }) => {
    const fetcher = vi.fn<typeof globalThis.fetch>();
    for (const items of pages) {
      fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ items, totalItems: items.length, pageInfo: {} })));
    }
    const catalogClient = new BackstageCatalogApi({
      baseUrl: 'http://localhost:7007',
      auth: { type: AuthType.BEARER, token: 'test-token' },
      fetch: fetcher,
    });
    const connection = await connectTestClient(createBackstageServer({ catalogClient, logger: noopLogger }));
    try {
      const result = await connection.client.callTool({ name: 'get_entities_by_system', arguments: args });
      expect(result.structuredContent).toEqual({ status: 'success', data });
      const sent = fetcher.mock.calls.map(([request]) => {
        if (!(request instanceof Request)) throw new Error('Expected a Catalog request');
        expect(request.headers.get('authorization')).toBe('Bearer test-token');
        const url = new URL(request.url);
        expect(`${request.method} ${url.origin}${url.pathname}`).toBe(
          'GET http://localhost:7007/api/catalog/entities/by-query'
        );
        return Object.fromEntries(url.searchParams);
      });
      expect(sent).toEqual(queries);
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
      expect(await connection.client.callTool({ name: 'get_entities_by_system', arguments: INPUT })).toMatchObject({
        isError: true,
        structuredContent: { error: { code: McpErrorCode.INSUFFICIENT_PERMISSIONS } },
      });
    } finally {
      await connection.close();
    }
  });
});
