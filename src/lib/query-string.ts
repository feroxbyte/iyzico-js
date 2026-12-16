/**
 * Builds `?key=value&...` from a params object, skipping `null` and `undefined` values.
 * Takes the endpoint's own params type, so a misspelled parameter is a type error.
 */
export function buildQueryString<T extends object>(params?: T): string {
	if (!params) return ''
	const search = new URLSearchParams()
	for (const [key, value] of Object.entries(params)) {
		if (value != null) search.set(key, String(value))
	}
	const str = search.toString()
	return str ? `?${str}` : ''
}
