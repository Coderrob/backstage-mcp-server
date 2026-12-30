import { connectTestClient, McpErrorCode, noopLogger } from '@coderrob/mcp-kernel';
import { describe, expect, it, vi } from 'vitest';

import { createBackstageServer } from '../../server.js';
import { AuthType } from '../../shared/constants/backstage-catalog.js';
import { BackstageCatalogApi } from '../api/backstage-catalog-api.js';
import { findUsersByNameTool } from './find_users_by_name.tool.js';

const INPUT = { name: { firstName: 'jane', lastName: 'doe' } };
const CASES = [
  {
    title: 'return only matching display names',
    args: { name: { firstName: 'jane', lastName: 'doe' } },
    pages: [
      [
        { apiVersion: 'v1', kind: 'User', metadata: { name: 'jane' }, spec: { profile: { displayName: 'Jane Doe' } } },
        {
          apiVersion: 'v1',
          kind: 'User',
          metadata: { name: 'janet' },
          spec: { profile: { displayName: 'Janet Roe' } },
        },
      ],
    ],
    queries: [{ limit: '500', filter: 'kind=User' }],
    data: [
      { apiVersion: 'v1', kind: 'User', metadata: { name: 'jane' }, spec: { profile: { displayName: 'Jane Doe' } } },
    ],
  },
  {
    title: 'apply an optional namespace',
    args: { name: { firstName: 'Jane' }, namespace: 'team' },
    pages: [
      [{ apiVersion: 'v1', kind: 'User', metadata: { name: 'jane' }, spec: { profile: { displayName: 'Jane Doe' } } }],
    ],
    queries: [{ limit: '500', filter: 'kind=User,metadata.namespace=team' }],
    data: [
      { apiVersion: 'v1', kind: 'User', metadata: { name: 'jane' }, spec: { profile: { displayName: 'Jane Doe' } } },
    ],
  },
];

describe('find_users_by_name tool', () => {
  it('should declare a valid read-only contract', () => {
    expect(findUsersByNameTool).toMatchObject({ kind: 'tool', name: 'find_users_by_name' });
    expect(findUsersByNameTool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(findUsersByNameTool.inputSchema.safeParse(INPUT).success).toBe(true);
    expect(findUsersByNameTool.inputSchema.safeParse({ ...INPUT, unexpected: true }).success).toBe(false);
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
      const result = await connection.client.callTool({ name: 'find_users_by_name', arguments: args });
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
      expect(await connection.client.callTool({ name: 'find_users_by_name', arguments: INPUT })).toMatchObject({
        isError: true,
        structuredContent: { error: { code: McpErrorCode.INSUFFICIENT_PERMISSIONS } },
      });
    } finally {
      await connection.close();
    }
  });
});
