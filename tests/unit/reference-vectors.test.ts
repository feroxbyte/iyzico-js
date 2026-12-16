/**
 * Known-answer vectors for request signing and price formatting.
 *
 * Sources (read at these commits):
 * - iyzipay-java   @ 85a63a2  src/test/java/com/iyzipay/{IyziAuthV2GeneratorTest,RequestFormatterTest}.java
 * - iyzipay-dotnet @ 1e32b0d  Iyzipay.Tests/{HashGeneratorV2Test,RequestFormatterTest}.cs
 *                             Iyzipay/IyzipayResourceV2.cs (FindUriPath)
 *
 * The V1 (PKI string / SHA-1) tests in those repos are not ported: this library is V2-only.
 */
import { describe, expect, it } from 'vitest'
import { generateAuthHeader } from '../../src/lib/auth.js'
import { formatPrice } from '../../src/lib/format.js'
import { SANDBOX_OPTIONS } from '../helpers.js'
import { createMockClient } from '../test-utils.js'

const PREFIX = 'IYZWSv2 '

// ═══════════════════════════════════════════════════════════════
//  Auth header — known hashes
// ═══════════════════════════════════════════════════════════════

describe('generateAuthHeader — known hashes', () => {
	// Java signs `path + new Gson().toJson(request)`. The test passes the String "[data=value]",
	// which Gson serializes as a JSON string and HTML-escapes `=` to `\u003d` (Gson's default).
	// Our function takes the pre-serialized body, so we pass exactly what Gson produced.
	const GSON_BODY = '"[data\\u003dvalue]"'

	it('should_generate_hash', async () => {
		const header = await generateAuthHeader('apiKey', 'secretKey', 'random', '/v2/uri?test=true', GSON_BODY)
		expect(header).toBe(
			`${PREFIX}YXBpS2V5OmFwaUtleSZyYW5kb21LZXk6cmFuZG9tJnNpZ25hdHVyZToxYzQwNGY3MjgyN2MyNTQxMjM0MzNlYmYxM2Y1Nzc5NzVkODA1YjYxMDMzMTM5ZjIwZjVmMTNjYWI3ZWFiYjYx`,
		)
	})

	it('should_generate_same_hash_when_uri_do_not_have_query_parameters', async () => {
		// Despite the Java test name, this hash differs from the one above: the generator signs
		// whatever path it is given. Stripping the query is the caller's job (see HttpClient below).
		const header = await generateAuthHeader('apiKey', 'secretKey', 'random', '/v2/uri', GSON_BODY)
		expect(header).toBe(
			`${PREFIX}YXBpS2V5OmFwaUtleSZyYW5kb21LZXk6cmFuZG9tJnNpZ25hdHVyZTphOTBlYzFhZWNkNjhlMzdjYzMwOTQyZjg1Y2U2YjBkNTM0MzVhNGNhNDVlMDQ3NjliNDZlM2MzNWQ4MWJmNmZl`,
		)
	})

	it('should_generate_hash_when_given_request_body_is_null_request', async () => {
		const header = await generateAuthHeader('apiKey', 'secretKey', 'random', '/v2/uri?test=true', undefined)
		expect(header).toBe(
			`${PREFIX}YXBpS2V5OmFwaUtleSZyYW5kb21LZXk6cmFuZG9tJnNpZ25hdHVyZTpiN2EyZjYzNGRlOWNkNTkzYWNjZDlhNTNhZjI4Zjc4YjgyZWM3NmRjMjYyN2Y2NTdmNjY0M2NmNjYyYzI2Njdh`,
		)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Auth header — structure
// ═══════════════════════════════════════════════════════════════

describe('generateAuthHeader — header structure', () => {
	function decode(header: string): string {
		return atob(header.slice(PREFIX.length))
	}

	it('Should_Generate_Hash_With_HMAC_SHA256', async () => {
		const header = await generateAuthHeader(
			'sandbox-apiKey',
			'sandbox-secretKey',
			'123456789',
			'/payment/3dsecure/auth',
			'{"locale":"tr","paymentId":"1"}',
		)
		expect(decode(header)).toMatch(/^apiKey:sandbox-apiKey&randomKey:123456789&signature:[0-9a-f]{64}$/)
	})

	it('Should_Generate_Consistent_Hash_For_Same_Input', async () => {
		const a = await generateAuthHeader('testApiKey', 'testSecretKey', 'randomKey123', '/v2/test/endpoint', undefined)
		const b = await generateAuthHeader('testApiKey', 'testSecretKey', 'randomKey123', '/v2/test/endpoint', undefined)
		expect(a).toBe(b)
	})

	it('Should_Generate_Different_Hash_For_Different_Secret', async () => {
		const a = await generateAuthHeader('testApiKey', 'secretKey1', 'randomKey123', '/v2/test/endpoint', undefined)
		const b = await generateAuthHeader('testApiKey', 'secretKey2', 'randomKey123', '/v2/test/endpoint', undefined)
		expect(a).not.toBe(b)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Signed path: everything after the host, up to `?`
// ═══════════════════════════════════════════════════════════════

describe('HttpClient — signed path', () => {
	/** Recomputes the expected header from the request we actually sent, signing `expectedPath`. */
	async function expectSignedPath(
		requests: ReturnType<typeof createMockClient>['requests'],
		expectedPath: string,
	): Promise<void> {
		const init = requests.at(-1)!.init as RequestInit
		const headers = init.headers as Record<string, string>
		const randomKey = headers['x-iyzi-rnd']!
		const body = init.body == null ? undefined : (init.body as string)
		const expected = await generateAuthHeader(
			SANDBOX_OPTIONS.apiKey,
			SANDBOX_OPTIONS.secretKey,
			randomKey,
			expectedPath,
			body,
		)
		expect(headers.Authorization).toBe(expected)
	}

	it('signs /payment/v2/3dsecure/auth in full (regression: iyzico error 11)', async () => {
		const { client, requests } = createMockClient({ status: 'success' })
		await client.payment.threeds.createV2({ paymentId: '1', paidPrice: '1.2', basketId: 'B1', currency: 'TRY' })
		expect(requests.at(-1)!.url).toBe('https://sandbox-api.iyzipay.com/payment/v2/3dsecure/auth')
		await expectSignedPath(requests, '/payment/v2/3dsecure/auth')
	})

	it('signs a V1-style POST path', async () => {
		const { client, requests } = createMockClient({ status: 'success' })
		await client.cancel.create({ paymentId: '1', ip: '85.34.78.112' })
		await expectSignedPath(requests, '/payment/cancel')
	})

	it('signs a /v2 GET path with no body', async () => {
		const { client, requests } = createMockClient({ status: 'success', data: {} })
		await client.subscription.product.retrieve('ref-123')
		await expectSignedPath(requests, '/v2/subscription/products/ref-123')
	})

	it('excludes the query string from the signed path', async () => {
		const { client, requests } = createMockClient({ status: 'success', data: { items: [] } })
		await client.subscription.product.list({ page: 2, count: 10 })
		expect(requests.at(-1)!.url).toContain('?')
		await expectSignedPath(requests, '/v2/subscription/products')
	})
})

// ═══════════════════════════════════════════════════════════════
//  Price formatting
// ═══════════════════════════════════════════════════════════════

describe('formatPrice — known values (string input)', () => {
	// .NET formats strings, like we do: every vector must match exactly.
	it.each([
		['0', '0.0'],
		['0.0', '0.0'],
		['1', '1.0'],
		['1.0', '1.0'],
		['1.000', '1.0'],
		['-1', '-1.0'],
		['-1.0', '-1.0'],
		['-1.000', '-1.0'],
		['0.3', '0.3'],
		['-0.3', '-0.3'],
		['10000', '10000.0'],
		['-10000', '-10000.0'],
		['99999999999999999999999999.99999999999999999999999', '99999999999999999999999999.99999999999999999999999'],
		['-99999999999999999999999999.99999999999999999999999', '-99999999999999999999999999.99999999999999999999999'],
	])('formatPrice(%j) → %j', (input, expected) => {
		expect(formatPrice(input)).toBe(expected)
	})
})

describe('formatPrice — known values (decimal input)', () => {
	// Java formats a BigDecimal, so its inputs are numbers rather than strings.
	it.each([
		['0', '0.0'],
		['0.0', '0.0'],
		['1', '1.0'],
		['1.0', '1.0'],
		['1.000', '1.0'],
		['-1', '-1.0'],
		['-1.0', '-1.0'],
		['-1.000', '-1.0'],
		['0.3', '0.3'],
		['-0.3', '-0.3'],
		['10000', '10000.0'],
		['-10000', '-10000.0'],
		['99999999999999999999999999.99999999999999999999999', '99999999999999999999999999.99999999999999999999999'],
		['-99999999999999999999999999.99999999999999999999999', '-99999999999999999999999999.99999999999999999999999'],
	])('formatPrice(%j) → %j', (input, expected) => {
		expect(formatPrice(input)).toBe(expected)
	})

	// `new BigDecimal("00001.000")` drops leading zeros while parsing, before formatPrice runs.
	// We format the string as given (as .NET does), so these do not match yet. `it.fails` keeps
	// them visible: once the planned Amount normalization (v2 phase 4) strips leading zeros,
	// these start passing, `it.fails` reports that, and they move into the table above.
	it.fails.each([
		['00000', '0.0'],
		['00000.0000', '0.0'],
		['00001.000', '1.0'],
		['-00001.000', '-1.0'],
		['00001100000.3000000', '1100000.3'],
		['0033001.0004400', '33001.00044'],
		['-0033001.0004400', '-33001.00044'],
		['0099999999999999999999999999.9999999999999999999999900', '99999999999999999999999999.99999999999999999999999'],
		['-0099999999999999999999999999.9999999999999999999999900', '-99999999999999999999999999.99999999999999999999999'],
	])('leading zeros: formatPrice(%j) → %j (BigDecimal normalization, not yet)', (input, expected) => {
		expect(formatPrice(input)).toBe(expected)
	})
})
