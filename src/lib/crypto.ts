const encoder = new TextEncoder()

/** Imported HMAC keys by secret. Most apps use one secret, so a few entries are plenty. */
const keyCache = new Map<string, Promise<CryptoKey>>()
const KEY_CACHE_LIMIT = 16

/**
 * Returns the HMAC-SHA256 key for `secret`, importing it on first use.
 * The promise is cached, so concurrent first calls share one import; a failed import is not cached.
 */
function hmacKey(secret: string): Promise<CryptoKey> {
	const cached = keyCache.get(secret)
	if (cached) return cached

	const key = crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
		'sign',
	])
	if (keyCache.size >= KEY_CACHE_LIMIT) keyCache.delete(keyCache.keys().next().value!)
	keyCache.set(secret, key)
	key.catch(() => keyCache.delete(secret))
	return key
}

/** Compute HMAC-SHA256 and return lowercase hex string */
export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
	const buffer = await crypto.subtle.sign('HMAC', await hmacKey(secret), encoder.encode(message))
	const bytes = new Uint8Array(buffer)
	let hex = ''
	for (const byte of bytes) {
		hex += byte.toString(16).padStart(2, '0')
	}
	return hex
}

/** Constant-time string comparison to prevent timing attacks */
export function timingSafeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false
	let result = 0
	for (let i = 0; i < a.length; i++) {
		result |= a.charCodeAt(i) ^ b.charCodeAt(i)
	}
	return result === 0
}
