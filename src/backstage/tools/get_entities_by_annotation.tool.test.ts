import { connectTestClient, McpErrorCode, noopLogger } from '@coderrob/mcp-kernel';
import { describe, expect, it, vi } from 'vitest';

import { createBackstageServer } from '../../server.js';
import { AuthType } from '../../shared/constants/backstage-catalog.js';
import { BackstageCatalogApi } from '../api/backstage-catalog-api.js';
import { getEntitiesByAnnotationTool } from './get_entities_by_annotation.tool.js';

const INPUT = { key: 'example.test/tier', value: 'gold' };
const CASES = [
  {
    title: 'match an exact annotation',
    args: { key: 'example.test/tier', value: 'gold' },
    pages: [[{ apiVersion: 'v1', kind: 'Component', metadata: { name: 'web' } }]],
    queries: [{ limit: '500', filter: 'metadata.annotations.example.test/tier=gold' }],
    data: [{ apiVersion: 'v1', kind: 'Component', metadata: { name: 'web' } }],
  },
  {
    title: 'apply optional kind and namespace',
    args: { key: 'example.test/tier', value: 'gold', kind: 'API', namespace: 'team' },
    pages: [[{ apiVersion: 'v1', kind: 'API', metadata: { name: 'orders' } }]],
    queries: [{ limit: '500', filter: 'metadata.annotations.example.test/tier=gold,kind=API,metadata.namespace=team' }],
    data: [{ apiVersion: 'v1', kind: 'API', metadata: { name: 'orders' } }],
  },
];

describe('get_entities_by_annotation tool', () => {
  it('should declare a valid read-only contract', () => {
    expect(getEntitiesByAnnotationTool).toMatchObject({ kind: 'tool', name: 'get_entities_by_annotation' });
    expect(getEntitiesByAnnotationTool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(getEntitiesByAnnotationTool.inputSchema.safeParse(INPUT).success).toBe(true);
    expect(getEntitiesByAnnotationTool.inputSchema.safeParse({ ...INPUT, unexpected: true }).success).toBe(false);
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
      const result = await connection.client.callTool({ name: 'get_entities_by_annotation', arguments: args });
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
      expect(await connection.client.callTool({ name: 'get_entities_by_annotation', arguments: INPUT })).toMatchObject({
        isError: true,
        structuredContent: { error: { code: McpErrorCode.INSUFFICIENT_PERMISSIONS } },
      });
    } finally {
      await connection.close();
    }
  });
});
