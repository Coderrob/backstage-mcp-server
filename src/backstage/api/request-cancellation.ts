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

import { AsyncLocalStorage } from 'node:async_hooks';

import type { McpMiddleware } from '@coderrob/mcp-kernel';

const requestSignals = new AsyncLocalStorage<AbortSignal>();

/**
 * Gets the signal that ends the MCP call now running.
 * @returns The signal, or undefined outside an MCP call.
 */
export function getRequestSignal(): AbortSignal | undefined {
  return requestSignals.getStore();
}

/**
 * Makes the signal of each MCP call available to the Catalog requests it sends, so that a cancelled call, a timeout, or
 * a shutdown also ends its open requests. The official Catalog client has no option for passing a signal.
 * @returns Middleware for any application context.
 */
export function requestCancellation<TContext>(): McpMiddleware<TContext> {
  return /** Runs the call with its signal in scope. */ async (invocation, next) =>
    requestSignals.run(invocation.request.signal, next);
}
