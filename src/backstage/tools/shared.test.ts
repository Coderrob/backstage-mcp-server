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

import { McpErrorCode, McpNotFoundError } from '@coderrob/mcp-kernel';
import { describe, expect, it } from 'vitest';

import { CatalogResultStatus, CatalogSortOrder } from '../../shared/constants/backstage-catalog.js';
import { AuthenticationError, ConfigurationError, LookupLimitError } from '../../shared/errors/error-handling.js';
import { queryEntitiesInputSchema } from '../../shared/schema.js';
import {
  catalogOptionalResult,
  catalogResult,
  toCatalogMcpError,
  toEntityRef,
  toQueryEntitiesRequest,
} from './shared.js';

describe('Catalog tool support', () => {
  it('should convert both supported entity-reference forms', () => {
    expect(toEntityRef('component:default/api')).toBe('component:default/api');
    expect(toEntityRef({ kind: 'Component', namespace: 'default', name: 'api' })).toBe('Component:default/api');
  });

  it('should build initial, legacy-order, and cursor query requests', () => {
    expect(toQueryEntitiesRequest(queryEntitiesInputSchema.parse({ limit: 2 }))).toEqual({ limit: 2 });
    expect(toQueryEntitiesRequest(queryEntitiesInputSchema.parse({ order: { field: 'metadata.name' } }))).toEqual({
      orderFields: { field: 'metadata.name', order: CatalogSortOrder.ASCENDING },
    });
    expect(
      toQueryEntitiesRequest(
        queryEntitiesInputSchema.parse({
          order: { field: 'metadata.name', order: CatalogSortOrder.DESCENDING },
          orderFields: { field: 'kind', order: CatalogSortOrder.ASCENDING },
        })
      )
    ).toEqual({ orderFields: { field: 'kind', order: CatalogSortOrder.ASCENDING } });
    expect(toQueryEntitiesRequest(queryEntitiesInputSchema.parse({ cursor: 'next', offset: 20 }))).toEqual({
      cursor: 'next',
    });
  });

  it('should create success envelopes with and without data', async () => {
    await expect(catalogResult(Promise.resolve({ value: 1 }), 'failure')).resolves.toMatchObject({
      structuredContent: { status: CatalogResultStatus.SUCCESS, data: { value: 1 } },
    });
    await expect(catalogResult(Promise.resolve(undefined), 'failure')).resolves.toMatchObject({
      structuredContent: { status: CatalogResultStatus.SUCCESS },
    });
  });

  it('should create optional success and typed absence results', async () => {
    await expect(catalogOptionalResult(Promise.resolve('value'), 'Thing', 'one', 'failure')).resolves.toMatchObject({
      structuredContent: { status: CatalogResultStatus.SUCCESS, data: 'value' },
    });
    await expect(catalogOptionalResult(Promise.resolve(undefined), 'Thing', 'one', 'failure')).rejects.toBeInstanceOf(
      McpNotFoundError
    );
  });

  it('should keep response bodies out of the cause that is logged', () => {
    const body = new Error('Request failed with status 502 Bad Gateway, <html>internal details</html>');
    const responseError = Object.assign(new Error('Request failed', { cause: body }), { statusCode: 502 });
    expect(toCatalogMcpError(responseError, 'safe').cause).toEqual(
      new Error('Backstage responded with HTTP status 502')
    );
    const textStatus = Object.assign(
      new Error('Request failed', { cause: Object.assign(body, { code: 'INTERNAL' }) }),
      { statusCode: '502' }
    );
    expect(toCatalogMcpError(textStatus, 'safe').cause).toEqual(new Error('Backstage request failed with Error'));
  });

  it.each([
    {
      error: new TypeError('fetch failed', {
        cause: Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }),
      }),
      message: 'Backstage request failed with TypeError (ECONNREFUSED)',
    },
    {
      error: new TypeError('fetch failed', { cause: Object.assign(new Error('failed'), { code: 'internal details' }) }),
      message: 'Backstage request failed with TypeError',
    },
    {
      error: new TypeError('"Bearer secret" is an invalid header value.'),
      message: 'Backstage request failed with TypeError',
    },
    {
      error: new SyntaxError('"internal details" is not valid JSON'),
      message: 'Backstage request failed with SyntaxError',
    },
    { error: 'internal details', message: 'Backstage request failed' },
  ])('should log "$message" without quoting the original message', ({ error, message }) => {
    expect(toCatalogMcpError(error, 'safe').cause).toEqual(new Error(message));
  });

  it('should keep failures written by this server', () => {
    const authentication = new AuthenticationError('Unable to read the Backstage bearer token file');
    const configuration = new ConfigurationError('Unsupported plugin');
    expect(toCatalogMcpError(authentication, 'safe').cause).toBe(authentication);
    expect(toCatalogMcpError(configuration, 'safe').cause).toBe(configuration);
    const limit = new LookupLimitError('Catalog lookup request budget exceeded');
    expect(toCatalogMcpError(limit, 'safe').cause).toBe(limit);
  });

  it('should map malformed and status-less failures to an upstream error', async () => {
    expect(toCatalogMcpError(null, 'safe')).toMatchObject({ code: McpErrorCode.UPSTREAM_ERROR, message: 'safe' });
    expect(toCatalogMcpError({ statusCode: 'bad' }, 'safe')).toMatchObject({ code: McpErrorCode.UPSTREAM_ERROR });
    await expect(catalogResult(Promise.reject(new Error('network')), 'safe')).rejects.toMatchObject({
      code: McpErrorCode.UPSTREAM_ERROR,
    });
    const forbiddenError = Object.assign(new Error('forbidden'), { statusCode: 403 });
    await expect(catalogOptionalResult(Promise.reject(forbiddenError), 'Thing', 'one', 'safe')).rejects.toMatchObject({
      code: McpErrorCode.INSUFFICIENT_PERMISSIONS,
    });
  });
});
