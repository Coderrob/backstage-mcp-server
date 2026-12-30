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

import { connectTestClient, noopLogger } from '@coderrob/mcp-kernel';
import { describe, expect, it, vi } from 'vitest';

import { createBackstageServer } from '../../server.js';
import { AuthType } from '../../shared/constants/backstage-catalog.js';
import { BackstageCatalogApi } from './backstage-catalog-api.js';
import { getRequestSignal } from './request-cancellation.js';

const ENTITY_UID = '123e4567-e89b-12d3-a456-426614174000';

/**
 * Creates a fetch whose requests stay open until their signal ends them.
 * @param signals - Receives the signal of each request.
 * @returns Fetch implementation for the Catalog client.
 */
function createHangingFetch(signals: AbortSignal[]): typeof globalThis.fetch {
  return async (_input, init) => {
    const signal = init?.signal;
    if (!signal) throw new Error('Expected a signal');
    signals.push(signal);
    return new Promise<Response>((_resolve, reject) => {
      signal.addEventListener('abort', () => {
        reject(new Error('aborted'));
      });
    });
  };
}

describe('request cancellation', () => {
  it('should end the Catalog request of a cancelled call only', async () => {
    const signals: AbortSignal[] = [];
    const catalogClient = new BackstageCatalogApi({
      baseUrl: 'http://localhost:7007',
      auth: { type: AuthType.BEARER, token: 'test-token' },
      fetch: createHangingFetch(signals),
    });
    const connection = await connectTestClient(createBackstageServer({ catalogClient, logger: noopLogger }));
    const controller = new AbortController();
    const cancelled = connection.client.callTool(
      { name: 'remove_entity_by_uid', arguments: { uid: ENTITY_UID } },
      { signal: controller.signal }
    );
    const cancelledResult = expect(cancelled).rejects.toThrow();
    await vi.waitFor(() => {
      expect(signals).toHaveLength(1);
    });
    const other = connection.client.callTool({ name: 'get_entities', arguments: {} });
    const otherResult = expect(other).rejects.toThrow();
    await vi.waitFor(() => {
      expect(signals).toHaveLength(2);
    });

    controller.abort();
    await cancelledResult;
    await vi.waitFor(() => {
      expect(signals[0]?.aborted).toBe(true);
    });
    expect(signals[1]?.aborted).toBe(false);

    await connection.close();
    await otherResult;
    expect(signals[1]?.aborted).toBe(true);
  });

  it('should have no signal outside an MCP call', () => {
    expect(getRequestSignal()).toBeUndefined();
  });
});
