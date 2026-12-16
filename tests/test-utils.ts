import { expect } from 'vitest'
import { Iyzipay } from '../src/client.js'
import type { IyzipayOptions } from '../src/client.js'
import { IyzipayApiError } from '../src/core/errors.js'
import { SANDBOX_OPTIONS } from './helpers.js'

// ─── Mock Client ─────────────────────────────────────────────

export interface CapturedRequest {
	url: string
	init: RequestInit | undefined
}

/**
 * An Iyzipay client whose `fetch` records every request and answers with `responseBody`.
 * `options` overrides `statusCode` and the client's `baseUrl` / `timeout`.
 */
export function createMockClient(
	responseBody: Record<string, unknown> = { status: 'success' },
	options: { statusCode?: number } & Partial<Pick<IyzipayOptions, 'baseUrl' | 'timeout'>> = {},
) {
	const { statusCode = 200, ...clientOptions } = options
	const requests: CapturedRequest[] = []

	const mockFetch: typeof globalThis.fetch = async (input, init) => {
		const url = typeof input === 'string' ? input : (input as Request).url
		requests.push({ url, init })
		return new Response(JSON.stringify(responseBody), {
			status: statusCode,
			headers: { 'Content-Type': 'application/json' },
		})
	}

	const client = new Iyzipay({ ...SANDBOX_OPTIONS, ...clientOptions, fetch: mockFetch })
	const lastInit = () => requests.at(-1)!.init as RequestInit

	return {
		client,
		requests,
		lastUrl: () => requests.at(-1)!.url,
		lastInit,
		lastHeaders: () => lastInit().headers as Record<string, string>,
		lastMethod: () => lastInit().method,
		lastBody: () => JSON.parse(lastInit().body as string),
		lastHasBody: () => lastInit().body != null,
	}
}

// ─── API errors ──────────────────────────────────────────────

/** Awaits `call`, asserts it rejects with `IyzipayApiError`, and returns the error for further checks. */
export async function expectApiError(call: Promise<unknown>): Promise<IyzipayApiError> {
	const error = await call.then(
		(value: unknown) => {
			throw new Error(`expected IyzipayApiError, but the call resolved with ${JSON.stringify(value)}`)
		},
		(e: unknown) => e,
	)
	expect(error).toBeInstanceOf(IyzipayApiError)
	return error as IyzipayApiError
}

// ─── Mock Response Factories ────────────────────────────────

/** Base success response — flat shape used by most iyzico V1 endpoints. */
export function mockSuccessResponse(overrides?: Record<string, unknown>) {
	return {
		status: 'success' as const,
		locale: 'tr',
		systemTime: Date.now(),
		conversationId: '123456789',
		...overrides,
	}
}

/** Data-wrapped success response — used by V2 endpoints (subscription, iyzilink). */
export function mockDataResponse(data: Record<string, unknown>, overrides?: Record<string, unknown>) {
	return {
		status: 'success' as const,
		systemTime: Date.now(),
		data,
		...overrides,
	}
}

/** Paginated data-wrapped response — extends `mockDataResponse` with pagination fields. */
export function mockPaginatedResponse(
	items: Record<string, unknown>[],
	pageOverrides?: Record<string, unknown>,
	overrides?: Record<string, unknown>,
) {
	return mockDataResponse(
		{
			totalCount: items.length,
			currentPage: 1,
			pageCount: 1,
			items,
			...pageOverrides,
		},
		overrides,
	)
}

export function mockErrorResponse(overrides?: {
	errorCode?: string
	errorMessage?: string
	errorGroup?: string
	conversationId?: string
}) {
	return {
		status: 'failure' as const,
		locale: 'tr',
		systemTime: Date.now(),
		errorCode: '10000',
		errorMessage: 'General error',
		errorGroup: 'VALIDATION',
		conversationId: '123456789',
		...overrides,
	}
}
