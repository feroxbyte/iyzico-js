import type { IyzipayOptions } from '../client.js'
import { generateAuthHeader } from '../lib/auth.js'
import {
	IyzipayApiError,
	IyzipayConfigError,
	IyzipayConnectionError,
	IyzipayParseError,
	IyzipayTimeoutError,
} from './errors.js'

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'

const DEFAULT_TIMEOUT = 30_000

export class HttpClient {
	private readonly apiKey: string
	private readonly secretKey: string
	private readonly baseUrl: string
	private readonly fetch: typeof globalThis.fetch
	private readonly timeout: number

	constructor(options: IyzipayOptions) {
		validateOptions(options)
		this.apiKey = options.apiKey
		this.secretKey = options.secretKey
		this.baseUrl = trimTrailingSlashes(options.baseUrl)
		this.fetch = options.fetch ?? globalThis.fetch
		this.timeout = options.timeout ?? DEFAULT_TIMEOUT
	}

	async get<T>(path: string): Promise<T> {
		return this.request('GET', path)
	}

	async post<T>(path: string, body?: unknown): Promise<T> {
		return this.request('POST', path, body)
	}

	async put<T>(path: string, body?: unknown): Promise<T> {
		return this.request('PUT', path, body)
	}

	async delete<T>(path: string, body?: unknown): Promise<T> {
		return this.request('DELETE', path, body)
	}

	async patch<T>(path: string, body?: unknown): Promise<T> {
		return this.request('PATCH', path, body)
	}

	private async request<T>(method: HttpMethod, path: string, body?: unknown): Promise<T> {
		const init = await this.buildRequestInit(method, path, body)
		const response = await this.send(path, init)
		return this.parse(path, response)
	}

	private async buildRequestInit(method: HttpMethod, path: string, body?: unknown): Promise<RequestInit> {
		const url = this.baseUrl + path
		const jsonBody = body != null ? JSON.stringify(body) : undefined
		const randomKey = generateIyziRnd()
		const uriPath = extractUriPath(url)

		const authorization = await generateAuthHeader(this.apiKey, this.secretKey, randomKey, uriPath, jsonBody)

		const headers: Record<string, string> = {
			Accept: 'application/json',
			Authorization: authorization,
			'x-iyzi-rnd': randomKey,
		}
		if (jsonBody) {
			headers['Content-Type'] = 'application/json'
		}

		return { method, headers, body: jsonBody, signal: AbortSignal.timeout(this.timeout) }
	}

	private async send(path: string, init: RequestInit): Promise<Response> {
		try {
			return await this.fetch(this.baseUrl + path, init)
		} catch (error) {
			if (isTimeoutError(error)) {
				throw new IyzipayTimeoutError(this.timeout, path)
			}
			throw new IyzipayConnectionError(path, error)
		}
	}

	private async parse<T>(path: string, response: Response): Promise<T> {
		let text: string
		try {
			text = await response.text()
		} catch (error) {
			throw new IyzipayConnectionError(path, error)
		}

		let body: unknown
		try {
			body = JSON.parse(text)
		} catch (error) {
			throw new IyzipayParseError(response.status, path, text, error)
		}

		// iyzico signals failure in the body, often with HTTP 200, and sometimes with a numeric
		// status such as { status: 404 }. Anything but status: 'success' is a failure.
		if (typeof body !== 'object' || body === null || (body as { status?: unknown }).status !== 'success') {
			throw new IyzipayApiError(response.status, path, body)
		}
		return body as T
	}
}

/**
 * Extracts the URI path used for HMAC signing: the request pathname, without the query string.
 *
 * This matches what iyzico verifies (and what iyzipay-node signs). Searching for `/v2`
 * anywhere in the URL is wrong: for `/payment/v2/3dsecure/auth` it would sign
 * `/v2/3dsecure/auth`, which iyzico rejects with error 11.
 */
function extractUriPath(url: string): string {
	return new URL(url).pathname
}

function isTimeoutError(error: unknown): boolean {
	return error instanceof DOMException && error.name === 'TimeoutError'
}

function generateIyziRnd(): string {
	const array = new Uint32Array(2)
	crypto.getRandomValues(array)
	return `${array[0]}${array[1]}`
}

/** Throws `IyzipayConfigError` for the first missing or invalid option. */
function validateOptions(options: IyzipayOptions): void {
	for (const key of ['apiKey', 'secretKey'] as const) {
		const value: unknown = options[key]
		if (typeof value !== 'string' || value.trim() === '') {
			throw new IyzipayConfigError(key, 'must be a non-empty string')
		}
	}

	let url: URL | undefined
	try {
		url = new URL(options.baseUrl)
	} catch {
		// reported below
	}
	if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:')) {
		throw new IyzipayConfigError(
			'baseUrl',
			'must be an absolute http(s) URL, e.g. https://sandbox-api.iyzipay.com or https://api.iyzipay.com',
		)
	}

	if (options.timeout !== undefined && !(Number.isFinite(options.timeout) && options.timeout > 0)) {
		throw new IyzipayConfigError('timeout', 'must be a positive number of milliseconds')
	}
	if (options.fetch !== undefined && typeof options.fetch !== 'function') {
		throw new IyzipayConfigError('fetch', 'must be a function')
	}
}

/** Removes trailing slashes. A loop, not `/\/+$/`, which takes quadratic time on many slashes not at the end. */
function trimTrailingSlashes(url: string): string {
	let end = url.length
	while (end > 0 && url[end - 1] === '/') end--
	return url.slice(0, end)
}
