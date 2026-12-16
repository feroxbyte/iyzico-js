import type { Locale } from './enum.js'

export interface BaseResponse {
	/** `'success'` or `'failure'` */
	status: 'success' | 'failure'
	/** Response locale. Some endpoints echo it uppercase (`'EN'`), and reporting endpoints leave it out. */
	locale?: Locale | Uppercase<Locale>
	/** Server timestamp in unix milliseconds */
	systemTime: number
	/** Echoed conversation ID for request correlation */
	conversationId?: string
}

export interface ErrorResponse extends BaseResponse {
	status: 'failure'
	/** iyzico error code */
	errorCode: string
	/** Human-readable error description */
	errorMessage: string
	/** Error category grouping (e.g. `NOT_SUFFICIENT_FUNDS`) — not always present in the response */
	errorGroup?: string
	/** Set when the payment was created but declined (e.g. insufficient funds) */
	paymentId?: string
}

export interface SuccessResponse extends BaseResponse {
	status: 'success'
}

/**
 * What a V1 (flat response) method resolves with: the endpoint's fields plus `status`, `locale`,
 * `systemTime` and `conversationId`. Failures throw {@link IyzipayApiError} instead.
 */
export type ApiResponse<T> = T & SuccessResponse

/** Fields common to all API requests */
export interface BaseRequest {
	/** @default 'tr' */
	locale?: Locale
	/** Merchant-side conversation ID for request correlation */
	conversationId?: string
}
