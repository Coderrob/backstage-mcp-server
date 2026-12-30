import { connectTestClient, McpErrorCode, noopLogger } from '@coderrob/mcp-kernel';
import { describe, expect, it, vi } from 'vitest';

import { createBackstageServer } from '../../server.js';
import { AuthType } from '../../shared/constants/backstage-catalog.js';
import { BackstageCatalogApi } from '../api/backstage-catalog-api.js';
import { getSubdomainsByDomainTool } from './get_subdomains_by_domain.tool.js';

const INPUT = { domainRef: 'domain:default/smoke' };
const CASES = [
  {
    title: 'return direct children only',
    args: { domainRef: 'domain:default/smoke' },
    pages: [[{ apiVersion: 'v1', kind: 'Domain', metadata: { name: 'retail' } }]],
    queries: [{ limit: '500', filter: 'relations.partOf=domain:default/smoke,kind=Domain' }],
    data: [{ apiVersion: 'v1', kind: 'Domain', metadata: { name: 'retail' } }],
  },
  {
    title: 'follow nested children',
    args: { domainRef: 'domain:default/smoke', recursive: true },
    pages: [
      [
        { apiVersion: 'v1', kind: 'Domain', metadata: { name: 'retail' } },
        { apiVersion: 'v1', kind: 'System', metadata: { name: 'checkout' } },
      ],
      [{ apiVersion: 'v1', kind: 'Domain', metadata: { name: 'stores' } }],
      [],
    ],
    queries: [
      { limit: '500', filter: 'relations.partOf=domain:default/smoke' },
      { limit: '500', filter: 'relations.partOf=domain:default/retail,relations.partOf=system:default/checkout' },
      { limit: '500', filter: 'relations.partOf=domain:default/stores' },
    ],
    data: [
      { apiVersion: 'v1', kind: 'Domain', metadata: { name: 'retail' } },
      { apiVersion: 'v1', kind: 'Domain', metadata: { name: 'stores' } },
    ],
  },
];

describe('get_subdomains_by_domain tool', () => {
  it('should declare a valid read-only contract', () => {
    expect(getSubdomainsByDomainTool).toMatchObject({ kind: 'tool', name: 'get_subdomains_by_domain' });
    expect(getSubdomainsByDomainTool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(getSubdomainsByDomainTool.inputSchema.safeParse(INPUT).success).toBe(true);
    expect(getSubdomainsByDomainTool.inputSchema.safeParse({ ...INPUT, unexpected: true }).success).toBe(false);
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
      const result = await connection.client.callTool({ name: 'get_subdomains_by_domain', arguments: args });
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
      expect(await connection.client.callTool({ name: 'get_subdomains_by_domain', arguments: INPUT })).toMatchObject({
        isError: true,
        structuredContent: { error: { code: McpErrorCode.INSUFFICIENT_PERMISSIONS } },
      });
    } finally {
      await connection.close();
    }
  });
});
