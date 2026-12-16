import type { Locale } from './enum.js'

// ─── V2 response envelopes ─────────────────────────────────────
// The wire shapes of V2 endpoints (subscription, iyzilink). Methods unwrap `data`,
// and failures throw IyzipayApiError, so callers rarely need these.

/** Base response shape for V2 API endpoints */
export interface ResponseBaseV2 {
	/** `'success'` or `'failure'` */
	status: 'success' | 'failure'
	/** Server timestamp in unix milliseconds */
	systemTime: number
	/** Response locale */
	locale?: Locale
	/** Echoed conversation ID for request correlation */
	conversationId?: string
}

/** Error response from V2 API endpoints */
export interface ResponseErrorV2 extends ResponseBaseV2 {
	status: 'failure'
	/** iyzico error code */
	errorCode: string
	/** Human-readable error description */
	errorMessage: string
}

/** Success response wrapping entity data in a `data` envelope */
export interface ResponseDataV2<T> extends ResponseBaseV2 {
	status: 'success'
	/** Response payload */
	data: T
}

/** Paginated data envelope used by V2 list/search endpoints */
export interface ResponsePaginatedDataV2<T> {
	/** Total number of records matching the query */
	totalCount: number
	/** Current page number */
	currentPage: number
	/** Total number of pages */
	pageCount: number
	/** Records on this page */
	items: T[]
}
