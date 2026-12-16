import { describe, expect, it } from 'vitest'
import { Iyzipay } from '../../src/client.js'
import type { IyzipayOptions } from '../../src/client.js'
import {
	IyzipayConfigError,
	IyzipayConnectionError,
	IyzipayError,
	IyzipayParseError,
	IyzipayTimeoutError,
} from '../../src/core/errors.js'
import { SANDBOX_OPTIONS } from '../helpers.js'
import { createMockClient, expectApiError } from '../test-utils.js'
import type { CapturedRequest } from '../test-utils.js'

// ─── Helpers ────────────────────────────────────────────────

function createClient(fetchImpl: typeof globalThis.fetch) {
	return new Iyzipay({ ...SANDBOX_OPTIONS, fetch: fetchImpl })
}

function headersOf(req: CapturedRequest) {
	return (req.init as RequestInit).headers as Record<string, string>
}

const V2_SUCCESS = { status: 'success' as const, data: {} }
const V2_PAGINATED = { status: 'success' as const, data: { items: [], totalCount: 0, currentPage: 1, pageCount: 0 } }

// ═══════════════════════════════════════════════════════════════
//  HTTP methods
// ═══════════════════════════════════════════════════════════════

describe('HttpClient — HTTP methods', () => {
	it('should use POST for create operations', async () => {
		const { client, lastMethod } = createMockClient()
		await client.cancel.create({ locale: 'tr', conversationId: '1', paymentId: '1', ip: '1.1.1.1' })
		expect(lastMethod()).toBe('POST')
	})

	it('should use GET for list operations', async () => {
		const { client, lastMethod } = createMockClient(V2_PAGINATED)
		await client.subscription.product.list({ page: 1, count: 10 })
		expect(lastMethod()).toBe('GET')
	})

	it('should use GET for retrieve-by-reference operations', async () => {
		const { client, lastMethod } = createMockClient(V2_SUCCESS)
		await client.subscription.product.retrieve('ref-123')
		expect(lastMethod()).toBe('GET')
	})

	it('should use PUT for update operations', async () => {
		const { client, lastMethod } = createMockClient()
		await client.marketplace.subMerchant.update({
			locale: 'tr',
			conversationId: '1',
			subMerchantKey: 'key',
			name: 'Updated',
			email: 'test@test.com',
			gsmNumber: '+905350000000',
			address: 'addr',
			iban: 'TR180006200119000006672315',
			contactName: 'John',
			contactSurname: 'Doe',
			identityNumber: '74300864791',
			currency: 'TRY',
		})
		expect(lastMethod()).toBe('PUT')
	})

	it('should use DELETE for delete operations', async () => {
		const { client, lastMethod } = createMockClient(V2_SUCCESS)
		await client.subscription.product.delete('ref-123')
		expect(lastMethod()).toBe('DELETE')
	})

	it('should use PATCH for status update operations', async () => {
		const { client, lastMethod } = createMockClient(V2_SUCCESS)
		await client.iyzilink.updateStatus('token-123', 'PASSIVE')
		expect(lastMethod()).toBe('PATCH')
	})
})

// ═══════════════════════════════════════════════════════════════
//  Request headers
// ═══════════════════════════════════════════════════════════════

describe('HttpClient — request headers', () => {
	it('should include Authorization header starting with IYZWSv2', async () => {
		const { client, lastHeaders } = createMockClient()
		await client.bin.check({ binNumber: '454671' })
		expect(lastHeaders().Authorization).toMatch(/^IYZWSv2 /)
	})

	it('should include x-iyzi-rnd header with numeric value', async () => {
		const { client, lastHeaders } = createMockClient()
		await client.bin.check({ binNumber: '454671' })
		expect(lastHeaders()['x-iyzi-rnd']).toMatch(/^\d+$/)
	})

	it('should include Accept: application/json', async () => {
		const { client, lastHeaders } = createMockClient()
		await client.bin.check({ binNumber: '454671' })
		expect(lastHeaders().Accept).toBe('application/json')
	})

	it('should include Content-Type when body is present', async () => {
		const { client, lastHeaders } = createMockClient()
		await client.cancel.create({ locale: 'tr', conversationId: '1', paymentId: '1', ip: '1.1.1.1' })
		expect(lastHeaders()['Content-Type']).toBe('application/json')
	})

	it('should NOT include Content-Type for bodyless requests', async () => {
		const { client, lastHeaders } = createMockClient(V2_SUCCESS)
		await client.subscription.product.retrieve('ref-123')
		expect(lastHeaders()['Content-Type']).toBeUndefined()
	})

	it('should generate unique x-iyzi-rnd per request', async () => {
		const { client, requests } = createMockClient()
		await client.bin.check({ binNumber: '454671' })
		await client.bin.check({ binNumber: '454671' })

		expect(headersOf(requests[0]!)['x-iyzi-rnd']).not.toBe(headersOf(requests[1]!)['x-iyzi-rnd'])
	})
})

// ═══════════════════════════════════════════════════════════════
//  Authorization header structure
// ═══════════════════════════════════════════════════════════════

describe('HttpClient — authorization header', () => {
	it('should encode apiKey, randomKey, and signature in base64', async () => {
		const { client, lastHeaders } = createMockClient()
		await client.bin.check({ binNumber: '454671' })

		const base64Part = lastHeaders().Authorization!.replace('IYZWSv2 ', '')
		const decoded = atob(base64Part)

		expect(decoded).toContain(`apiKey:${SANDBOX_OPTIONS.apiKey}`)
		expect(decoded).toMatch(/randomKey:\d+/)
		expect(decoded).toMatch(/signature:[a-f0-9]{64}/)
	})

	it('should produce different signatures for different request bodies', async () => {
		const { client, requests } = createMockClient()
		await client.cancel.create({ locale: 'tr', conversationId: '1', paymentId: 'pay-1', ip: '1.1.1.1' })
		await client.cancel.create({ locale: 'tr', conversationId: '2', paymentId: 'pay-2', ip: '2.2.2.2' })

		expect(headersOf(requests[0]!).Authorization).not.toBe(headersOf(requests[1]!).Authorization)
	})

	it('should include auth header on GET requests (no body)', async () => {
		const { client, lastHeaders } = createMockClient(V2_SUCCESS)
		await client.subscription.product.retrieve('ref-123')

		const base64Part = lastHeaders().Authorization!.replace('IYZWSv2 ', '')
		const decoded = atob(base64Part)
		expect(decoded).toContain(`apiKey:${SANDBOX_OPTIONS.apiKey}`)
		expect(decoded).toMatch(/signature:[a-f0-9]{64}/)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Body serialization
// ═══════════════════════════════════════════════════════════════

describe('HttpClient — body serialization', () => {
	it('should serialize request body as JSON string', async () => {
		const { client, lastInit } = createMockClient()
		await client.cancel.create({ locale: 'tr', conversationId: '123', paymentId: 'pay-1', ip: '1.2.3.4' })

		expect(typeof lastInit().body).toBe('string')
		const parsed = JSON.parse(lastInit().body as string)
		expect(parsed.locale).toBe('tr')
		expect(parsed.paymentId).toBe('pay-1')
	})

	it('should not include body for GET requests', async () => {
		const { client, lastInit } = createMockClient(V2_SUCCESS)
		await client.subscription.product.retrieve('ref-123')
		expect(lastInit().body).toBeUndefined()
	})

	it('should not include body for bodyless DELETE requests', async () => {
		const { client, lastInit } = createMockClient(V2_SUCCESS)
		await client.iyzilink.delete('token-123')
		expect(lastInit().body).toBeUndefined()
	})

	it('should not include body for bodyless PATCH requests', async () => {
		const { client, lastInit } = createMockClient(V2_SUCCESS)
		await client.iyzilink.updateStatus('token-123', 'PASSIVE')
		expect(lastInit().body).toBeUndefined()
	})
})

// ═══════════════════════════════════════════════════════════════
//  URL construction
// ═══════════════════════════════════════════════════════════════

describe('HttpClient — URL construction', () => {
	it('should construct full URL from baseUrl + path', async () => {
		const { client, lastUrl } = createMockClient()
		await client.bin.check({ binNumber: '454671' })
		expect(lastUrl()).toBe('https://sandbox-api.iyzipay.com/payment/bin/check')
	})

	it('should strip trailing slashes from baseUrl', async () => {
		const { client, lastUrl } = createMockClient(
			{ status: 'success' },
			{
				baseUrl: 'https://sandbox-api.iyzipay.com///',
			},
		)
		await client.bin.check({ binNumber: '454671' })
		expect(lastUrl()).toBe('https://sandbox-api.iyzipay.com/payment/bin/check')
	})

	it('should use /v2 prefix for subscription endpoints', async () => {
		const { client, lastUrl } = createMockClient(V2_SUCCESS)
		await client.subscription.product.retrieve('ref-123')
		expect(lastUrl()).toBe('https://sandbox-api.iyzipay.com/v2/subscription/products/ref-123')
	})

	it('should append query string for list endpoints', async () => {
		const { client, lastUrl } = createMockClient(V2_PAGINATED)
		await client.subscription.product.list({ page: 1, count: 10 })
		expect(lastUrl()).toContain('/v2/subscription/products?')
		expect(lastUrl()).toContain('page=1')
		expect(lastUrl()).toContain('count=10')
	})
})

// ═══════════════════════════════════════════════════════════════
//  Timeout
// ═══════════════════════════════════════════════════════════════

describe('HttpClient — timeout', () => {
	it('should attach AbortSignal to requests', async () => {
		const { client, lastInit } = createMockClient()
		await client.bin.check({ binNumber: '454671' })
		expect(lastInit().signal).toBeInstanceOf(AbortSignal)
	})

	it('should throw IyzipayTimeoutError on request timeout', async () => {
		const client = createClient(async () => {
			throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
		})

		await expect(client.bin.check({ binNumber: '454671' })).rejects.toThrow(IyzipayTimeoutError)
	})

	it('should default to 30_000ms timeout', async () => {
		const client = createClient(async () => {
			throw new DOMException('timeout', 'TimeoutError')
		})

		const error = await client.bin.check({ binNumber: '454671' }).catch((e: unknown) => e)

		expect(error).toBeInstanceOf(IyzipayTimeoutError)
		expect((error as IyzipayTimeoutError).timeoutMs).toBe(30_000)
	})

	it('should include timeout duration and path in error', async () => {
		const client = new Iyzipay({
			...SANDBOX_OPTIONS,
			timeout: 5000,
			fetch: async () => {
				throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
			},
		})

		const error = await client.bin.check({ binNumber: '454671' }).catch((e: unknown) => e)

		expect(error).toBeInstanceOf(IyzipayTimeoutError)
		const e = error as IyzipayTimeoutError
		expect(e.timeoutMs).toBe(5000)
		expect(e.path).toBe('/payment/bin/check')
		expect(e.message).toContain('5000ms')
	})

	it('should inherit from IyzipayError', async () => {
		const client = createClient(async () => {
			throw new DOMException('timeout', 'TimeoutError')
		})

		await expect(client.bin.check({ binNumber: '454671' })).rejects.toThrow(IyzipayError)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Connection errors
// ═══════════════════════════════════════════════════════════════

describe('HttpClient — connection errors', () => {
	it('should throw IyzipayConnectionError on network failure', async () => {
		const client = createClient(async () => {
			throw new TypeError('fetch failed')
		})

		await expect(client.bin.check({ binNumber: '454671' })).rejects.toThrow(IyzipayConnectionError)
	})

	it('should include the original error as cause', async () => {
		const original = new TypeError('fetch failed')
		const client = createClient(async () => {
			throw original
		})

		const error = await client.bin.check({ binNumber: '454671' }).catch((e: unknown) => e)

		expect(error).toBeInstanceOf(IyzipayConnectionError)
		const e = error as IyzipayConnectionError
		expect(e.cause).toBe(original)
		expect(e.path).toBe('/payment/bin/check')
		expect(e.message).toContain('fetch failed')
	})

	it('should throw IyzipayConnectionError when response.text() fails', async () => {
		const client = new Iyzipay({
			...SANDBOX_OPTIONS,
			fetch: async () =>
				({
					text: async () => {
						throw new TypeError('body stream already read')
					},
				}) as unknown as Response,
		})

		const error = await client.bin.check({ binNumber: '454671' }).catch((e: unknown) => e)

		expect(error).toBeInstanceOf(IyzipayConnectionError)
		expect((error as IyzipayConnectionError).message).toContain('body stream already read')
	})

	it('should inherit from IyzipayError', async () => {
		const client = createClient(async () => {
			throw new TypeError('fetch failed')
		})

		await expect(client.bin.check({ binNumber: '454671' })).rejects.toThrow(IyzipayError)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Parse errors
// ═══════════════════════════════════════════════════════════════

describe('HttpClient — parse errors', () => {
	it('should throw IyzipayParseError when response is not JSON', async () => {
		const client = createClient(async () => {
			return new Response('<html>502 Bad Gateway</html>', {
				status: 502,
				headers: { 'Content-Type': 'text/html' },
			})
		})

		await expect(client.bin.check({ binNumber: '454671' })).rejects.toThrow(IyzipayParseError)
	})

	it('should include HTTP status, raw body, and path in error', async () => {
		const htmlBody = '<html>503 Service Unavailable</html>'
		const client = createClient(async () => {
			return new Response(htmlBody, {
				status: 503,
				headers: { 'Content-Type': 'text/html' },
			})
		})

		const error = await client.bin.check({ binNumber: '454671' }).catch((e: unknown) => e)

		expect(error).toBeInstanceOf(IyzipayParseError)
		const e = error as IyzipayParseError
		expect(e.httpStatus).toBe(503)
		expect(e.rawBody).toBe(htmlBody)
		expect(e.path).toBe('/payment/bin/check')
		expect(e.message).toContain('503')
	})

	it('should throw on empty response body', async () => {
		const client = createClient(async () => {
			return new Response('', { status: 200 })
		})

		await expect(client.bin.check({ binNumber: '454671' })).rejects.toThrow(IyzipayParseError)
	})

	it('should parse valid JSON regardless of Content-Type header', async () => {
		const client = new Iyzipay({
			...SANDBOX_OPTIONS,
			fetch: async () =>
				new Response(JSON.stringify({ status: 'success', locale: 'tr', systemTime: 1 }), {
					status: 200,
					headers: { 'Content-Type': 'text/plain' },
				}),
		})

		await expect(client.bin.check({ binNumber: '454671' })).resolves.toMatchObject({ status: 'success' })
	})

	it('should inherit from IyzipayError', async () => {
		const client = createClient(async () => {
			return new Response('not json', { status: 200 })
		})

		await expect(client.bin.check({ binNumber: '454671' })).rejects.toThrow(IyzipayError)
	})
})

// ═══════════════════════════════════════════════════════════════
//  API errors throw IyzipayApiError
// ═══════════════════════════════════════════════════════════════

/** A client whose every request gets `body` back, with HTTP status `status`. */
function clientAnswering(body: unknown, status = 200) {
	return createClient(async () => new Response(JSON.stringify(body), { status }))
}

describe('HttpClient — API errors', () => {
	it("should throw IyzipayApiError with iyzico's error fields", async () => {
		const body = {
			status: 'failure',
			errorCode: '10051',
			errorMessage: 'Kart limiti yetersiz',
			errorGroup: 'NOT_SUFFICIENT_FUNDS',
			paymentId: '39417974',
			conversationId: 'conv-1',
			locale: 'tr',
			systemTime: 1,
		}

		const error = await expectApiError(clientAnswering(body).bin.check({ binNumber: '454671' }))

		expect(error).toMatchObject({
			errorCode: '10051',
			errorMessage: 'Kart limiti yetersiz',
			errorGroup: 'NOT_SUFFICIENT_FUNDS',
			paymentId: '39417974',
			conversationId: 'conv-1',
			httpStatus: 200,
			path: '/payment/bin/check',
			response: body,
		})
		expect(error.message).toBe('iyzico error 10051: Kart limiti yetersiz (/payment/bin/check)')
	})

	it('should be catchable as IyzipayError', async () => {
		await expect(
			clientAnswering({ status: 'failure', errorCode: '1', errorMessage: 'x' }).bin.check({
				binNumber: '454671',
			}),
		).rejects.toThrow(IyzipayError)
	})

	it('should throw for a numeric status, as iyzico sends on some failed DELETEs', async () => {
		const error = await expectApiError(
			clientAnswering({ status: 404, errorCode: '1', errorMessage: 'System error' }, 404).iyzilink.delete(
				'token',
			),
		)

		expect(error).toMatchObject({ errorCode: '1', httpStatus: 404 })
	})

	it('should read a numeric errorCode as a string and handle a missing message', async () => {
		const error = await expectApiError(
			clientAnswering({ status: 'failure', errorCode: 12 }).bin.check({ binNumber: '454671' }),
		)

		expect(error).toMatchObject({ errorCode: '12', errorMessage: undefined, errorGroup: undefined })
		expect(error.message).toBe('iyzico error 12: no message (/payment/bin/check)')
	})

	it.each([[{}], [{ status: 'ok' }], [null], ['success'], [[1, 2]]])(
		'should throw for a body without status: success (%j)',
		async (body) => {
			const error = await expectApiError(clientAnswering(body).bin.check({ binNumber: '454671' }))

			expect(error.errorCode).toBeUndefined()
			expect(error.message).toBe('iyzico returned an unexpected response for /payment/bin/check (HTTP 200)')
		},
	)

	it('should resolve with the body when status is success', async () => {
		const body = { status: 'success', locale: 'tr', systemTime: 1, binNumber: '454671' }

		await expect(clientAnswering(body).bin.check({ binNumber: '454671' })).resolves.toEqual(body)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Client options validation
// ═══════════════════════════════════════════════════════════════

describe('new Iyzipay — options validation', () => {
	it.each([
		['apiKey', { apiKey: '' }],
		['apiKey', { apiKey: '   ' }],
		['apiKey', { apiKey: undefined }],
		['secretKey', { secretKey: '' }],
		['baseUrl', { baseUrl: '' }],
		['baseUrl', { baseUrl: 'sandbox-api.iyzipay.com' }],
		['baseUrl', { baseUrl: 'ftp://sandbox-api.iyzipay.com' }],
		['timeout', { timeout: 0 }],
		['timeout', { timeout: -1 }],
		['timeout', { timeout: Number.NaN }],
		['fetch', { fetch: 'not a function' }],
	])('should reject an invalid %s (%o)', (option, override) => {
		const create = () => new Iyzipay({ ...SANDBOX_OPTIONS, ...override } as unknown as IyzipayOptions)

		expect(create).toThrow(IyzipayConfigError)
		expect(create).toThrow(expect.objectContaining({ option }))
	})

	it('should be catchable as IyzipayError', () => {
		expect(() => new Iyzipay({ ...SANDBOX_OPTIONS, apiKey: '' })).toThrow(IyzipayError)
	})

	it.each(['https://sandbox-api.iyzipay.com', 'https://api.iyzipay.com/', 'http://localhost:8080'])(
		'should accept baseUrl %s',
		(baseUrl) => {
			expect(() => new Iyzipay({ ...SANDBOX_OPTIONS, baseUrl })).not.toThrow()
		},
	)
})
