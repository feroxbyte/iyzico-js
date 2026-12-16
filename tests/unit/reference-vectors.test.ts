/**
 * Known-answer vectors for request signing and price formatting.
 *
 * Sources (read at these commits):
 * - iyzipay-java   @ 85a63a2  src/test/java/com/iyzipay/{IyziAuthV2GeneratorTest,RequestFormatterTest}.java
 * - iyzipay-dotnet @ 1e32b0d  Iyzipay.Tests/{HashGeneratorV2Test,RequestFormatterTest}.cs
 *                             Iyzipay/IyzipayResourceV2.cs (FindUriPath)
 *
 * Each test notes the upstream test it comes from (`// java: …`, `// dotnet: …`).
 * The V1 (PKI string / SHA-1) tests in those repos are not ported: this library is V2-only.
 */
import { describe, expect, it } from 'vitest'
import { generateAuthHeader } from '../../src/lib/auth.js'
import { formatPrice } from '../../src/lib/format.js'
import { SANDBOX_OPTIONS } from '../helpers.js'
import { createMockClient } from '../test-utils.js'

const PREFIX = 'IYZWSv2 '

function decodeAuth(header: string): string {
	return atob(header.slice(PREFIX.length))
}

/**
 * Returns the Authorization header of the last request, and the header we would expect
 * if the request had been signed over `expectedPath` (same random key and body).
 */
async function signedHeaders(
	requests: ReturnType<typeof createMockClient>['requests'],
	expectedPath: string,
): Promise<{ actual: string; expected: string }> {
	const init = requests.at(-1)!.init as RequestInit
	const headers = init.headers as Record<string, string>
	const body = init.body == null ? undefined : (init.body as string)
	const expected = await generateAuthHeader(
		SANDBOX_OPTIONS.apiKey,
		SANDBOX_OPTIONS.secretKey,
		headers['x-iyzi-rnd']!,
		expectedPath,
		body,
	)
	return { actual: headers.Authorization!, expected }
}

// ═══════════════════════════════════════════════════════════════
//  Auth header — known hashes
// ═══════════════════════════════════════════════════════════════

describe('generateAuthHeader — known hashes', () => {
	// Java signs `path + new Gson().toJson(request)`. The test passes the String "[data=value]",
	// which Gson serializes as a JSON string and HTML-escapes `=` to `\u003d` (Gson's default).
	// Our function takes the pre-serialized body, so we pass exactly what Gson produced.
	const GSON_BODY = '"[data\\u003dvalue]"'

	// java: should_generate_hash
	it('should match the Java hash for a path with a query string', async () => {
		const header = await generateAuthHeader('apiKey', 'secretKey', 'random', '/v2/uri?test=true', GSON_BODY)
		expect(header).toBe(
			`${PREFIX}YXBpS2V5OmFwaUtleSZyYW5kb21LZXk6cmFuZG9tJnNpZ25hdHVyZToxYzQwNGY3MjgyN2MyNTQxMjM0MzNlYmYxM2Y1Nzc5NzVkODA1YjYxMDMzMTM5ZjIwZjVmMTNjYWI3ZWFiYjYx`,
		)
	})

	// java: should_generate_same_hash_when_uri_do_not_have_query_parameters
	// Despite the Java name, this hash differs from the one above: the generator signs whatever
	// path it is given. Stripping the query is the caller's job (see the HttpClient tests below).
	it('should match the Java hash for a path without a query string', async () => {
		const header = await generateAuthHeader('apiKey', 'secretKey', 'random', '/v2/uri', GSON_BODY)
		expect(header).toBe(
			`${PREFIX}YXBpS2V5OmFwaUtleSZyYW5kb21LZXk6cmFuZG9tJnNpZ25hdHVyZTphOTBlYzFhZWNkNjhlMzdjYzMwOTQyZjg1Y2U2YjBkNTM0MzVhNGNhNDVlMDQ3NjliNDZlM2MzNWQ4MWJmNmZl`,
		)
	})

	// java: should_generate_hash_when_given_request_body_is_null_request
	it('should match the Java hash when there is no body', async () => {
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
	// dotnet: Should_Generate_Hash_With_HMAC_SHA256
	it('should encode apiKey, randomKey and a hex HMAC-SHA256 signature', async () => {
		const header = await generateAuthHeader(
			'sandbox-apiKey',
			'sandbox-secretKey',
			'123456789',
			'/payment/3dsecure/auth',
			'{"locale":"tr","paymentId":"1"}',
		)
		expect(decodeAuth(header)).toMatch(/^apiKey:sandbox-apiKey&randomKey:123456789&signature:[0-9a-f]{64}$/)
	})

	// dotnet: Should_Generate_Consistent_Hash_For_Same_Input
	it('should be deterministic for the same input', async () => {
		const a = await generateAuthHeader(
			'testApiKey',
			'testSecretKey',
			'randomKey123',
			'/v2/test/endpoint',
			undefined,
		)
		const b = await generateAuthHeader(
			'testApiKey',
			'testSecretKey',
			'randomKey123',
			'/v2/test/endpoint',
			undefined,
		)
		expect(a).toBe(b)
	})

	// dotnet: Should_Generate_Different_Hash_For_Different_Secret
	it('should differ when the secret key differs', async () => {
		const a = await generateAuthHeader('testApiKey', 'secretKey1', 'randomKey123', '/v2/test/endpoint', undefined)
		const b = await generateAuthHeader('testApiKey', 'secretKey2', 'randomKey123', '/v2/test/endpoint', undefined)
		expect(a).not.toBe(b)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Signed path: everything after the host, up to `?`
// ═══════════════════════════════════════════════════════════════

describe('HttpClient — signed path', () => {
	it('should sign /payment/v2/3dsecure/auth in full (regression: iyzico error 11)', async () => {
		const { client, requests } = createMockClient({ status: 'success' })
		await client.payment.threeds.createV2({ paymentId: '1', paidPrice: '1.2', basketId: 'B1', currency: 'TRY' })

		expect(requests.at(-1)!.url).toBe('https://sandbox-api.iyzipay.com/payment/v2/3dsecure/auth')
		const { actual, expected } = await signedHeaders(requests, '/payment/v2/3dsecure/auth')
		expect(actual).toBe(expected)
	})

	it('should sign a V1 POST path', async () => {
		const { client, requests } = createMockClient({ status: 'success' })
		await client.cancel.create({ paymentId: '1', ip: '85.34.78.112' })

		const { actual, expected } = await signedHeaders(requests, '/payment/cancel')
		expect(actual).toBe(expected)
	})

	it('should sign a /v2 GET path with no body', async () => {
		const { client, requests } = createMockClient({ status: 'success', data: {} })
		await client.subscription.product.retrieve('ref-123')

		const { actual, expected } = await signedHeaders(requests, '/v2/subscription/products/ref-123')
		expect(actual).toBe(expected)
	})

	it('should exclude the query string from the signed path', async () => {
		const { client, requests } = createMockClient({ status: 'success', data: { items: [] } })
		await client.subscription.product.list({ page: 2, count: 10 })

		expect(requests.at(-1)!.url).toContain('?')
		const { actual, expected } = await signedHeaders(requests, '/v2/subscription/products')
		expect(actual).toBe(expected)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Price formatting
// ═══════════════════════════════════════════════════════════════

// Vectors shared by both SDKs' RequestFormatterTest (dotnet: Should_Format_Price_Given_String_Value,
// java: should_format_price_given_string_value). .NET formats strings like we do; Java formats a
// BigDecimal. Every vector here must match exactly.
const SHARED_PRICE_VECTORS: [string, string][] = [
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
]

describe('formatPrice — known values', () => {
	// Java's leading-zero vectors (`"00001.000"` → `"1.0"`) are not ported: Java parses the price into a
	// BigDecimal first, which drops the zeros. formatPrice works on the string as given, as .NET does, and
	// its only caller (fromKurus) never produces leading zeros. iyzico reads "001.0" as 1 anyway.
	it.each(SHARED_PRICE_VECTORS)('should format %j as %j', (input, expected) => {
		expect(formatPrice(input)).toBe(expected)
	})
})
