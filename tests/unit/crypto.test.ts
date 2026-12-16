import { afterEach, describe, expect, it, vi } from 'vitest'
import { hmacSha256Hex, timingSafeEqual } from '../../src/lib/crypto.js'

// ═══════════════════════════════════════════════════════════════
//  hmacSha256Hex
// ═══════════════════════════════════════════════════════════════

describe('hmacSha256Hex', () => {
	it('should match the known V2 test vector from iyzipay-node', async () => {
		// From iyzipay-node UtilsTest.js:
		//   secretKey = "secret_key"
		//   message   = randomString + uri + JSON.stringify(body)
		//           = "random_string" + "uri" + '"body"'
		const hex = await hmacSha256Hex('secret_key', 'random_stringuri"body"')
		expect(hex).toBe('017508921a29ee5601bcd1fbe83efd2e2be43af02eceff30cf2e91a539aab355')
	})

	it('should return lowercase hex string', async () => {
		const hex = await hmacSha256Hex('key', 'message')
		expect(hex).toMatch(/^[0-9a-f]{64}$/)
	})

	it('should produce different outputs for different messages', async () => {
		const a = await hmacSha256Hex('key', 'message-a')
		const b = await hmacSha256Hex('key', 'message-b')
		expect(a).not.toBe(b)
	})

	it('should produce different outputs for different keys', async () => {
		const a = await hmacSha256Hex('key-a', 'message')
		const b = await hmacSha256Hex('key-b', 'message')
		expect(a).not.toBe(b)
	})

	it('should handle empty message', async () => {
		const hex = await hmacSha256Hex('key', '')
		expect(hex).toMatch(/^[0-9a-f]{64}$/)
	})
})

// ═══════════════════════════════════════════════════════════════
//  timingSafeEqual
// ═══════════════════════════════════════════════════════════════

describe('timingSafeEqual', () => {
	it('should return true for equal strings', () => {
		expect(timingSafeEqual('abc', 'abc')).toBe(true)
	})

	it('should return false for different strings of same length', () => {
		expect(timingSafeEqual('abc', 'abd')).toBe(false)
	})

	it('should return false for different lengths', () => {
		expect(timingSafeEqual('abc', 'abcd')).toBe(false)
	})

	it('should return true for empty strings', () => {
		expect(timingSafeEqual('', '')).toBe(true)
	})

	it('should return false when only last character differs', () => {
		expect(timingSafeEqual('abcdef', 'abcdeg')).toBe(false)
	})

	it('should work with hex digest strings', () => {
		const sig = '017508921a29ee5601bcd1fbe83efd2e2be43af02eceff30cf2e91a539aab355'
		expect(timingSafeEqual(sig, sig)).toBe(true)
		expect(timingSafeEqual(sig, `${sig.slice(0, -1)}6`)).toBe(false)
	})
})

// ═══════════════════════════════════════════════════════════════
//  hmacSha256Hex — key cache
//  Each test uses its own secret: the cache lives for the whole module.
// ═══════════════════════════════════════════════════════════════

describe('hmacSha256Hex — key cache', () => {
	afterEach(() => {
		vi.restoreAllMocks()
	})

	it('should import the key once for repeated calls with the same secret', async () => {
		const importKey = vi.spyOn(crypto.subtle, 'importKey')

		const first = await hmacSha256Hex('cache-secret-repeat', 'a')
		await hmacSha256Hex('cache-secret-repeat', 'b')
		await hmacSha256Hex('cache-secret-repeat', 'a')

		expect(importKey).toHaveBeenCalledTimes(1)
		expect(await hmacSha256Hex('cache-secret-repeat', 'a')).toBe(first)
	})

	it('should share one import between concurrent first calls', async () => {
		const importKey = vi.spyOn(crypto.subtle, 'importKey')

		await Promise.all([1, 2, 3].map((n) => hmacSha256Hex('cache-secret-concurrent', String(n))))

		expect(importKey).toHaveBeenCalledTimes(1)
	})

	it('should keep secrets apart', async () => {
		const a = await hmacSha256Hex('cache-secret-a', 'message')
		const b = await hmacSha256Hex('cache-secret-b', 'message')

		expect(a).not.toBe(b)
	})

	it('should retry the import after a failed one', async () => {
		const importKey = vi.spyOn(crypto.subtle, 'importKey').mockRejectedValueOnce(new Error('import failed'))

		await expect(hmacSha256Hex('cache-secret-retry', 'm')).rejects.toThrow('import failed')
		await expect(hmacSha256Hex('cache-secret-retry', 'm')).resolves.toMatch(/^[0-9a-f]{64}$/)

		expect(importKey).toHaveBeenCalledTimes(2)
	})

	it('should evict the oldest key after 16 secrets', async () => {
		await hmacSha256Hex('cache-secret-evict-0', 'm')
		for (let i = 1; i <= 16; i++) await hmacSha256Hex(`cache-secret-evict-${i}`, 'm')
		const importKey = vi.spyOn(crypto.subtle, 'importKey')

		await hmacSha256Hex('cache-secret-evict-16', 'm')
		expect(importKey).not.toHaveBeenCalled()
		await hmacSha256Hex('cache-secret-evict-0', 'm')
		expect(importKey).toHaveBeenCalledTimes(1)
	})
})
