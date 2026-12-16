import { describe, expect, it } from 'vitest'
import { Iyzipay } from '../../src/client.js'
import { buildPaymentRequest, randomId, SANDBOX_OPTIONS } from '../helpers.js'
import { expectApiError } from '../test-utils.js'

const sandbox = new Iyzipay(SANDBOX_OPTIONS)

// ═══════════════════════════════════════════════════════════════
//  reporting.getPaymentDetails
// ═══════════════════════════════════════════════════════════════

describe('reporting.getPaymentDetails', () => {
	it('should return payment details by paymentId', async () => {
		// Create a payment first so we have a valid paymentId to query
		const paymentRes = await sandbox.payment.create(buildPaymentRequest())

		const res = await sandbox.reporting.getPaymentDetails({
			paymentId: paymentRes.paymentId,
		})

		expect(res.payments).toBeInstanceOf(Array)
		expect(res.payments.length).toBeGreaterThanOrEqual(1)
		const payment = res.payments[0]!
		expect(String(payment.paymentId)).toBe(String(paymentRes.paymentId))
		expect(payment.currency).toBe('TRY')
		expect(payment.itemTransactions).toBeInstanceOf(Array)
	})

	it('should return payment details by paymentConversationId', async () => {
		const convId = `report-${randomId()}`
		await sandbox.payment.create(buildPaymentRequest({ conversationId: convId }))

		const res = await sandbox.reporting.getPaymentDetails({
			paymentConversationId: convId,
		})

		expect(res.payments.length).toBeGreaterThanOrEqual(1)
	})

	it('should echo conversationId back in response', async () => {
		const paymentRes = await sandbox.payment.create(buildPaymentRequest())

		const convId = `echo-${randomId()}`
		const res = await sandbox.reporting.getPaymentDetails({
			paymentId: paymentRes.paymentId,
			conversationId: convId,
		})

		expect(res.conversationId).toBe(convId)
	})

	// TODO: Implement — see comment below
	it('should fail when neither paymentId nor paymentConversationId is provided', async () => {
		const res = await expectApiError(sandbox.reporting.getPaymentDetails({}))
		expect(res.errorCode).toBeTruthy()
	})
})

// ═══════════════════════════════════════════════════════════════
//  reporting.getDailyTransactions
// ═══════════════════════════════════════════════════════════════

describe('reporting.getDailyTransactions', () => {
	it("should return a page of yesterday's transactions", async () => {
		// The report lags behind new payments, so a payment made here may not be listed yet.
		// Yesterday is a finished day, and the shared sandbox has transactions on every day.
		const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)

		const res = await sandbox.reporting.getDailyTransactions({
			page: 1,
			transactionDate: yesterday,
		})

		expect(res.transactions.length).toBeGreaterThan(0)
		expect(res.currentPage).toBe(1)
		expect(res.totalPageCount).toBeGreaterThanOrEqual(1)
	})

	it('should echo conversationId back in response', async () => {
		const today = new Date().toISOString().slice(0, 10)
		const convId = `daily-${randomId()}`

		const res = await sandbox.reporting.getDailyTransactions({
			page: 1,
			transactionDate: today,
			conversationId: convId,
		})

		expect(res.conversationId).toBe(convId)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Scroll transactions (cursor pagination)
// ═══════════════════════════════════════════════════════════════

describe('reporting.getScrollTransactions', () => {
	it('should return a page of transactions and a cursor that moves to the next page', async () => {
		const today = new Date().toISOString().slice(0, 10)

		const first = await sandbox.reporting.getScrollTransactions({
			transactionDate: today,
			documentScrollVoSortingOrder: 'ASC',
		})

		expect(first.transactions).toBeInstanceOf(Array)
		if (first.transactions.length === 0 || !first.lastId) return

		const second = await sandbox.reporting.getScrollTransactions({
			transactionDate: today,
			documentScrollVoSortingOrder: 'ASC',
			lastId: first.lastId,
		})

		const firstIds = new Set(first.transactions.map((t) => t.transactionId))
		expect(second.transactions.filter((t) => firstIds.has(t.transactionId))).toEqual([])
	})

	it('should fail with an empty transactionDate', async () => {
		const res = await expectApiError(sandbox.reporting.getScrollTransactions({ transactionDate: '' }))

		expect(res.errorCode).toBeTruthy()
		expect(res.errorMessage).toBeTruthy()
	})
})

// ═══════════════════════════════════════════════════════════════
//  Settlement reports
// ═══════════════════════════════════════════════════════════════

describe('reporting.getPayoutCompleted', () => {
	it('should return the completed payouts for a day', async () => {
		const conversationId = `payout-${randomId()}`
		const res = await sandbox.reporting.getPayoutCompleted({ conversationId, date: '2025-01-01 00:00:00' })

		expect(res.conversationId).toBe(conversationId)
		expect(res.payoutCompletedTransactions).toBeInstanceOf(Array)
	})
})

describe('reporting.getBouncedPayments', () => {
	it('should return the bounced transfers for a day', async () => {
		const conversationId = `bounced-${randomId()}`
		const res = await sandbox.reporting.getBouncedPayments({ conversationId, date: '2025-01-01 00:00:00' })

		expect(res.conversationId).toBe(conversationId)
		expect(res.bouncedRows).toBeInstanceOf(Array)
	})
})
