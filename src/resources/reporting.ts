import type { HttpClient } from '../core/http.js'
import { buildQueryString } from '../lib/query-string.js'
import type { ApiResponse } from '../types/common/api.js'
import type {
	ReportingBouncedPaymentsResponse,
	ReportingDailyTransactionsParams,
	ReportingDailyTransactionsResponse,
	ReportingPaymentDetailsParams,
	ReportingPaymentDetailsResponse,
	ReportingPayoutCompletedResponse,
	ReportingScrollTransactionsParams,
	ReportingScrollTransactionsResponse,
	ReportingSettlementRequest,
} from '../types/reporting.js'

export class ReportingResource {
	constructor(private http: HttpClient) {}

	/**
	 * Retrieve detailed payment information by `paymentId` or `paymentConversationId`.
	 *
	 * @remarks
	 * The reporting service returns the current status of payments, refund results,
	 * and fraud statuses. At least one of `paymentId` or `paymentConversationId`
	 * must be provided.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.reporting.getPaymentDetails({ paymentId: '12345678' })
	 * for (const p of res.payments) {
	 *   console.log(p.paymentId, p.paymentStatus)
	 * }
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/ek-servisler/raporlama-servisi | Raporlama Servisi}
	 */
	async getPaymentDetails(
		params: ReportingPaymentDetailsParams,
	): Promise<ApiResponse<ReportingPaymentDetailsResponse>> {
		return this.http.get(`/v2/reporting/payment/details${buildQueryString(params)}`)
	}

	/**
	 * List daily payment, cancel, and refund transactions for a specific date.
	 *
	 * @remarks
	 * Returns a paginated list of all transactions (payments, cancels, refunds)
	 * that occurred on the given `transactionDate`. Use `page` for pagination.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.reporting.getDailyTransactions({
	 *   page: 1,
	 *   transactionDate: '2025-07-24',
	 * })
	 * console.log(`Page ${res.currentPage} of ${res.totalPageCount}`)
	 * for (const tx of res.transactions) {
	 *   console.log(tx.transactionType, tx.paymentId)
	 * }
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/ek-servisler/raporlama-servisi | Raporlama Servisi}
	 */
	async getDailyTransactions(
		params: ReportingDailyTransactionsParams,
	): Promise<ApiResponse<ReportingDailyTransactionsResponse>> {
		return this.http.get(`/v2/reporting/payment/transactions${buildQueryString(params)}`)
	}

	/**
	 * Get a day's transactions with cursor pagination.
	 *
	 * @remarks
	 * Returns the same transaction items as {@link getDailyTransactions}. Pass the response's
	 * `lastId` back as `lastId` to get the next page.
	 *
	 * @example
	 * ```ts
	 * let lastId: string | undefined
	 * do {
	 *   const res = await iyzipay.reporting.getScrollTransactions({ transactionDate: '2025-07-24', lastId })
	 *   handle(res.transactions)
	 *   lastId = res.transactions.length > 0 ? res.lastId : undefined
	 * } while (lastId)
	 * ```
	 *
	 * Not in iyzico's public docs: verified against the sandbox only.
	 */
	async getScrollTransactions(
		params: ReportingScrollTransactionsParams,
	): Promise<ApiResponse<ReportingScrollTransactionsResponse>> {
		return this.http.get(`/v2/reporting/payment/scroll-transactions${buildQueryString(params)}`)
	}

	/**
	 * Get the payouts completed on a day (settlement report).
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.reporting.getPayoutCompleted({ date: '2025-07-24 00:00:00' })
	 * ```
	 *
	 * Not in iyzico's public docs: verified against the sandbox only.
	 */
	async getPayoutCompleted(
		request: ReportingSettlementRequest,
	): Promise<ApiResponse<ReportingPayoutCompletedResponse>> {
		return this.http.post('/reporting/settlement/payoutcompleted', request)
	}

	/**
	 * Get the bank transfers that bounced on a day (settlement report).
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.reporting.getBouncedPayments({ date: '2025-07-24 00:00:00' })
	 * ```
	 *
	 * Not in iyzico's public docs: verified against the sandbox only.
	 */
	async getBouncedPayments(
		request: ReportingSettlementRequest,
	): Promise<ApiResponse<ReportingBouncedPaymentsResponse>> {
		return this.http.post('/reporting/settlement/bounced', request)
	}
}
