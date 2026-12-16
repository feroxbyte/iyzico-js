/**
 * Base class of every error iyzico-js throws: API failures ({@link IyzipayApiError}),
 * invalid options, and transport failures (network, timeout, unreadable response).
 * A malformed amount is a programming error and throws a plain `TypeError` instead.
 * Catch it to handle all of them at once.
 */
export class IyzipayError extends Error {
	override name = 'IyzipayError'
}

/**
 * Thrown when iyzico answers with anything other than `status: 'success'`:
 * a declined card, a validation error, an unknown reference code, and so on.
 *
 * `errorCode`, `errorMessage` and `errorGroup` are iyzico's own fields. `response` is the
 * whole response body, for fields this class doesn't lift out.
 *
 * @example
 * ```ts
 * try {
 *   await iyzipay.payment.create(request)
 * } catch (e) {
 *   if (e instanceof IyzipayApiError) {
 *     console.log(e.errorCode)    // '10051'
 *     console.log(e.errorMessage) // 'Kart limiti yetersiz, yetersiz bakiye'
 *     console.log(e.errorGroup)   // 'NOT_SUFFICIENT_FUNDS'
 *     console.log(e.paymentId)    // set when the payment was created but declined
 *   }
 * }
 * ```
 */
export class IyzipayApiError extends IyzipayError {
	override name = 'IyzipayApiError'

	/** iyzico's error code, e.g. `'10051'`. */
	readonly errorCode: string | undefined
	/** iyzico's error message, in the request's locale. */
	readonly errorMessage: string | undefined
	/** Error category, e.g. `'NOT_SUFFICIENT_FUNDS'`. Only some errors have one. */
	readonly errorGroup: string | undefined
	/** Set when a payment was created but declined. */
	readonly paymentId: string | undefined
	/** Echo of the request's `conversationId`, when iyzico returns it. */
	readonly conversationId: string | undefined

	constructor(
		/** HTTP status of the response. iyzico often answers errors with 200. */
		readonly httpStatus: number,
		/** Request path, e.g. `'/payment/auth'`. */
		readonly path: string,
		/** The whole response body. */
		readonly response: unknown,
	) {
		const body = (typeof response === 'object' && response !== null ? response : {}) as Record<string, unknown>
		const text = (key: string) => (body[key] == null ? undefined : String(body[key]))
		const errorCode = text('errorCode')
		const errorMessage = text('errorMessage')
		super(
			errorCode === undefined
				? `iyzico returned an unexpected response for ${path} (HTTP ${httpStatus})`
				: `iyzico error ${errorCode}: ${errorMessage ?? 'no message'} (${path})`,
		)
		this.errorCode = errorCode
		this.errorMessage = errorMessage
		this.errorGroup = text('errorGroup')
		this.paymentId = text('paymentId')
		this.conversationId = text('conversationId')
	}
}

/**
 * Thrown by `new Iyzipay(options)` when an option is missing or invalid,
 * so a misconfigured client fails at startup instead of on its first request.
 *
 * @example
 * ```ts
 * new Iyzipay({ apiKey: '', secretKey: 'sk', baseUrl: 'https://api.iyzipay.com' })
 * // IyzipayConfigError: apiKey must be a non-empty string
 * ```
 */
export class IyzipayConfigError extends IyzipayError {
	override name = 'IyzipayConfigError'

	constructor(
		readonly option: string,
		message: string,
	) {
		super(`${option} ${message}`)
	}
}

/**
 * Thrown when a request exceeds the configured timeout.
 *
 * @example
 * ```ts
 * try {
 *   await iyzipay.payment.create(req)
 * } catch (e) {
 *   if (e instanceof IyzipayTimeoutError) {
 *     console.log(e.timeoutMs) // 30000
 *   }
 * }
 * ```
 */
export class IyzipayTimeoutError extends IyzipayError {
	override name = 'IyzipayTimeoutError'

	constructor(
		readonly timeoutMs: number,
		readonly path: string,
	) {
		super(`Request to ${path} timed out after ${timeoutMs}ms`)
	}
}

/**
 * Thrown when `fetch` fails due to a network error (DNS failure, connection refused, etc.).
 *
 * The original error is available via the standard `cause` property.
 */
export class IyzipayConnectionError extends IyzipayError {
	override name = 'IyzipayConnectionError'

	constructor(
		readonly path: string,
		cause: unknown,
	) {
		super(`Network error on request to ${path}: ${cause instanceof Error ? cause.message : String(cause)}`, {
			cause,
		})
	}
}

/**
 * Thrown when the API response body cannot be parsed as JSON.
 *
 * This typically means iyzico returned an HTML error page (e.g. 502/503)
 * instead of a JSON response.
 */
export class IyzipayParseError extends IyzipayError {
	override name = 'IyzipayParseError'

	constructor(
		readonly httpStatus: number,
		readonly path: string,
		readonly rawBody: string,
		cause: unknown,
	) {
		super(`Expected JSON response from ${path} but got HTTP ${httpStatus}`, { cause })
	}
}
