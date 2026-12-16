/**
 * Records real sandbox responses as typed fixtures in `tests/fixtures/responses/`.
 *
 * Each fixture is a TypeScript module ending in `satisfies <ResponseType>`, so `pnpm check`
 * fails if iyzico's real response has a field our types lack, lacks a field our types require,
 * or has a field of the wrong type. Re-record after changing response types:
 *
 *   pnpm fixtures:record
 *
 * Only runs when RECORD_FIXTURES=1. Creates and cleans up its own sandbox records.
 *
 * Methods unwrap and validate responses, so fixtures are taken from the raw body `fetch` received
 * (and from `IyzipayApiError.response` for failures), not from what the methods return.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { describe, expect, it, onTestFinished } from 'vitest'
import { Iyzipay } from '../../src/client.js'
import {
	buildCardCreateRequest,
	buildCheckoutFormRequest,
	buildIyzilinkCreateRequest,
	buildMarketplacePaymentRequest,
	buildPaymentCard,
	buildPaymentRequest,
	buildPayWithIyzicoRequest,
	buildPersonalSubMerchantRequest,
	buildThreeDSRequest,
	randomId,
	SANDBOX_OPTIONS,
} from '../helpers.js'
import { expectApiError } from '../test-utils.js'

const OUT_DIR = new URL('../fixtures/responses/', import.meta.url)
const RECORDED_ON = new Date().toISOString().slice(0, 10)

/** The raw JSON body of the last response the sandbox client received. */
let lastBody: unknown
const sandbox = new Iyzipay({
	...SANDBOX_OPTIONS,
	fetch: async (input, init) => {
		const response = await fetch(input, init)
		lastBody = await response
			.clone()
			.json()
			.catch(() => undefined)
		return response
	},
})
const recorded: { name: string; type: string; typeImports: string[] }[] = []

function toModuleName(name: string): string {
	return name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`).replace(/\./g, '-')
}

/**
 * Transaction reports return every transaction in the shared sandbox that day.
 * Keep two of each transactionType: enough to cover every shape without thousands of lines.
 */
function trimTransactions(response: unknown): unknown {
	if (typeof response !== 'object' || response === null || !('transactions' in response)) return response
	const { transactions } = response as { transactions: { transactionType: string }[] }
	const seen = new Map<string, number>()
	const kept = transactions.filter((tx) => {
		const count = seen.get(tx.transactionType) ?? 0
		seen.set(tx.transactionType, count + 1)
		return count < 2
	})
	return { ...response, transactions: kept }
}

/** Saves `response` as `<name>.ts`, checked against `type` (built from the names in `typeImports`). */
function save(name: string, response: unknown, type: string, typeImports: string[]): void {
	const source = [
		`// Recorded from the iyzico sandbox on ${RECORDED_ON} by tests/integration/record-fixtures.test.ts.`,
		'// Do not edit by hand: run `pnpm fixtures:record` instead.',
		`import type { ${typeImports.toSorted().join(', ')} } from '../../../src/index.js'`,
		'',
		`export default ${JSON.stringify(trimTransactions(response), null, '\t')} satisfies ${type}`,
		'',
	].join('\n')
	writeFileSync(new URL(`${toModuleName(name)}.ts`, OUT_DIR), source)
	recorded.push({ name, type, typeImports })
}

/** Awaits `call` and saves the raw response body behind it, checked against `type`. */
async function record<T>(name: string, call: Promise<T>, type: string, typeImports: string[]): Promise<T> {
	const result = await call
	save(name, lastBody, type, typeImports)
	return result
}

/** V1 success: flat fields next to status/locale/systemTime. */
const v1 = <T>(name: string, call: Promise<T>, responseType: string) =>
	record(name, call, `${responseType} & SuccessResponse`, [responseType, 'SuccessResponse'])

/** V2 success: payload wrapped in `data`. */
const v2 = <T>(name: string, call: Promise<T>, dataType: string) =>
	record(name, call, `ResponseDataV2<${dataType}>`, [dataType, 'ResponseDataV2'])

/** V2 paginated success. */
const v2Page = <T>(name: string, call: Promise<T>, itemType: string) =>
	record(name, call, `ResponseDataV2<ResponsePaginatedDataV2<${itemType}>>`, [
		itemType,
		'ResponseDataV2',
		'ResponsePaginatedDataV2',
	])

/** A failure: saves the error body iyzico sent. */
async function failure(name: string, call: Promise<unknown>, type: 'ErrorResponse' | 'ResponseErrorV2') {
	const error = await expectApiError(call)
	save(name, error.response, type, [type])
}

describe.runIf(process.env.RECORD_FIXTURES === '1')('record sandbox response fixtures', () => {
	it('should record one fixture per endpoint', { timeout: 180_000 }, async () => {
		rmSync(OUT_DIR, { recursive: true, force: true })
		mkdirSync(OUT_DIR, { recursive: true })

		// Sandbox records to delete, newest first, when the test ends (also if it fails partway).
		const cleanup: (() => Promise<unknown>)[] = []
		onTestFinished(async () => {
			const errors: unknown[] = []
			for (const step of cleanup.toReversed()) await step().catch((e: unknown) => errors.push(e))
			if (errors.length > 0) throw new AggregateError(errors, 'sandbox cleanup failed')
		})

		// ─── Payments ───
		const payment = await v1(
			'payment.create',
			sandbox.payment.create(buildPaymentRequest()),
			'PaymentCreateResponse',
		)
		await v1(
			'payment.retrieve',
			sandbox.payment.retrieve({ paymentId: payment.paymentId }),
			'PaymentRetrieveResponse',
		)
		const preAuth = await v1(
			'payment.createPreAuth',
			sandbox.payment.createPreAuth(buildPaymentRequest()),
			'PaymentPreAuthCreateResponse',
		)
		await v1(
			'payment.createPostAuth',
			sandbox.payment.createPostAuth({ paymentId: preAuth.paymentId, paidPrice: '1.1', ip: '85.34.78.112' }),
			'PaymentPostAuthCreateResponse',
		)
		await v1(
			'payment.threeds.initialize',
			sandbox.payment.threeds.initialize(buildThreeDSRequest()),
			'ThreeDSInitializeResponse',
		)
		const checkout = await v1(
			'payment.checkoutForm.initialize',
			sandbox.payment.checkoutForm.initialize(buildCheckoutFormRequest()),
			'CheckoutFormInitializeResponse',
		)
		await v1(
			'payment.payWithIyzico.initialize',
			sandbox.payment.payWithIyzico.initialize(buildPayWithIyzicoRequest()),
			'PayWithIyzicoInitializeResponse',
		)

		// ─── Cancel / refund ───
		const toCancel = await sandbox.payment.create(buildPaymentRequest())
		await v1(
			'cancel.create',
			sandbox.cancel.create({ paymentId: toCancel.paymentId, ip: '85.34.78.112' }),
			'CancelResponse',
		)
		const toRefund = await sandbox.payment.create(buildPaymentRequest())
		await v1(
			'refund.create',
			sandbox.refund.create({
				paymentTransactionId: toRefund.itemTransactions[0]!.paymentTransactionId,
				price: '0.1',
				ip: '85.34.78.112',
			}),
			'RefundResponse',
		)

		// ─── BIN / installment ───
		await v1('bin.check', sandbox.bin.check({ binNumber: '552879' }), 'BinCheckResponse')
		await v1(
			'installment.query',
			sandbox.installment.query({ binNumber: '552879', price: '100.0' }),
			'InstallmentQueryResponse',
		)

		// ─── Card storage ───
		const card = await v1(
			'cardStorage.create',
			sandbox.cardStorage.create(buildCardCreateRequest({ externalId: randomId() })),
			'CardCreateResponse',
		)
		cleanup.push(() => sandbox.cardStorage.delete({ cardUserKey: card.cardUserKey, cardToken: card.cardToken }))
		await v1('cardStorage.list', sandbox.cardStorage.list({ cardUserKey: card.cardUserKey }), 'CardListResponse')

		// ─── Marketplace ───
		const subMerchant = await v1(
			'marketplace.subMerchant.create',
			sandbox.marketplace.subMerchant.create(buildPersonalSubMerchantRequest()),
			'SubMerchantCreateResponse',
		)
		const marketplacePayment = await sandbox.payment.create(
			buildMarketplacePaymentRequest(subMerchant.subMerchantKey),
		)
		await v1(
			'marketplace.approval.approve',
			sandbox.marketplace.approval.approve({
				paymentTransactionId: marketplacePayment.itemTransactions[0]!.paymentTransactionId,
			}),
			'ApprovalResponse',
		)

		// ─── iyzilink ───
		const link = await v2(
			'iyzilink.create',
			sandbox.iyzilink.create(buildIyzilinkCreateRequest()),
			'IyzilinkCreateOrUpdateData',
		)
		cleanup.push(() => sandbox.iyzilink.delete(link.token))
		await v2('iyzilink.retrieve', sandbox.iyzilink.retrieve(link.token), 'IyzilinkProduct')
		await v2('iyzilink.list', sandbox.iyzilink.list({ page: 1, count: 2 }), 'IyzilinkListData')

		// ─── Subscription ───
		const product = await v2(
			'subscription.product.create',
			sandbox.subscription.product.create({ name: `Fixture Product ${randomId()}` }),
			'SubscriptionProductData',
		)
		cleanup.push(() => sandbox.subscription.product.delete(product.referenceCode))
		const plan = await v2(
			'subscription.pricingPlan.create',
			sandbox.subscription.pricingPlan.create(product.referenceCode, {
				name: 'Monthly',
				price: 10,
				currencyCode: 'TRY',
				paymentInterval: 'MONTHLY',
				paymentIntervalCount: 1,
				planPaymentType: 'RECURRING',
			}),
			'PricingPlanData',
		)
		cleanup.push(() => sandbox.subscription.pricingPlan.delete(plan.referenceCode))
		const subscription = await v2(
			'subscription.initialize',
			sandbox.subscription.initialize({
				pricingPlanReferenceCode: plan.referenceCode,
				subscriptionInitialStatus: 'ACTIVE',
				paymentCard: buildPaymentCard(),
				customer: {
					name: 'John',
					surname: 'Doe',
					email: `fixture${Date.now()}@email.com`,
					gsmNumber: '+905555555555',
					identityNumber: '74300864791',
					billingAddress: {
						contactName: 'John Doe',
						city: 'Istanbul',
						country: 'Turkey',
						address: 'Nidakule Goztepe',
					},
				},
			}),
			'SubscriptionInitializeData',
		)
		cleanup.push(() => sandbox.subscription.cancel(subscription.referenceCode))
		await v2(
			'subscription.retrieve',
			sandbox.subscription.retrieve(subscription.referenceCode),
			'SubscriptionDetailItem',
		)
		await v2(
			'subscription.customer.retrieve',
			sandbox.subscription.customer.retrieve(subscription.customerReferenceCode),
			'SubscriptionCustomerData',
		)
		await v2Page(
			'subscription.customer.list',
			sandbox.subscription.customer.list({ page: 1, count: 2 }),
			'SubscriptionCustomerData',
		)

		// ─── Reporting ───
		const today = new Date().toISOString().slice(0, 10)
		await v1(
			'reporting.getPaymentDetails',
			sandbox.reporting.getPaymentDetails({ paymentId: payment.paymentId }),
			'ReportingPaymentDetailsResponse',
		)
		await v1(
			'reporting.getDailyTransactions',
			sandbox.reporting.getDailyTransactions({ page: 1, transactionDate: today }),
			'ReportingDailyTransactionsResponse',
		)
		await v1(
			'reporting.getScrollTransactions',
			sandbox.reporting.getScrollTransactions({ transactionDate: today }),
			'ReportingScrollTransactionsResponse',
		)
		await v1(
			'reporting.getPayoutCompleted',
			sandbox.reporting.getPayoutCompleted({ date: `${today} 00:00:00` }),
			'ReportingPayoutCompletedResponse',
		)
		await v1(
			'reporting.getBouncedPayments',
			sandbox.reporting.getBouncedPayments({ date: `${today} 00:00:00` }),
			'ReportingBouncedPaymentsResponse',
		)

		// ─── Failures ───
		await failure(
			'payment.create.failure',
			sandbox.payment.create(
				buildPaymentRequest({ paymentCard: { ...buildPaymentCard(), cardNumber: '4111111111111129' } }),
			),
			'ErrorResponse',
		)
		await failure(
			'payment.checkoutForm.retrieve.failure',
			sandbox.payment.checkoutForm.retrieve({ token: checkout.token }),
			'ErrorResponse',
		)
		await failure(
			'subscription.retrieve.failure',
			sandbox.subscription.retrieve('does-not-exist'),
			'ResponseErrorV2',
		)

		// ─── Index, so every fixture is type-checked and importable ───
		const index = recorded
			.map((r) => r.name)
			.toSorted()
			.map(
				(name) =>
					`export { default as ${name.replace(/\.(\w)/g, (_, c: string) => c.toUpperCase())} } from './${toModuleName(name)}.js'`,
			)
		writeFileSync(new URL('index.ts', OUT_DIR), `${index.join('\n')}\n`)

		expect(readdirSync(OUT_DIR).length).toBe(recorded.length + 1)
	})
})
