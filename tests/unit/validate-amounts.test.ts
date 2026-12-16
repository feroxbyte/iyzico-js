import { describe, expect, it } from 'vitest'
import type { Iyzipay } from '../../src/client.js'
import type { BasketItem } from '../../src/types/common/sub-objects.js'
import type { PaymentCreateRequest } from '../../src/types/payment/payment.js'
import {
	buildCheckoutFormRequest,
	buildIyzilinkCreateRequest,
	buildPaymentRequest,
	buildPayWithIyzicoRequest,
	buildThreeDSRequest,
} from '../helpers.js'
import { createMockClient, mockSuccessResponse } from '../test-utils.js'

// The client checks only the format of amounts. Business rules (positive prices, basket totals,
// installment counts) are iyzico's: a request that breaks one is sent, and iyzico rejects it.

const item = (price: BasketItem['price'], extra?: Partial<BasketItem>): BasketItem => ({
	id: `BI-${price}`,
	name: 'Ring',
	category1: 'Jewelry',
	itemType: 'PHYSICAL',
	price,
	...extra,
})

/** Calls `call`, expecting a TypeError naming `field` before anything is sent. */
async function expectRejected(call: (client: Iyzipay) => Promise<unknown>, field: string) {
	const { client, requests } = createMockClient(mockSuccessResponse())
	const error = await call(client).catch((e: unknown) => e)

	expect(error).toBeInstanceOf(TypeError)
	// The message starts with the field name, e.g. "basketItems[1].price must be a decimal string …"
	expect((error as TypeError).message.split(' ')[0]).toBe(field)
	expect(requests).toHaveLength(0)
}

/** Calls `call`, expecting it to reach `fetch`. */
async function expectSent(call: (client: Iyzipay) => Promise<unknown>) {
	const { client, requests } = createMockClient(mockSuccessResponse())
	await call(client)
	expect(requests).toHaveLength(1)
}

const pay = (overrides: Partial<PaymentCreateRequest>) => (client: Iyzipay) =>
	client.payment.create(buildPaymentRequest(overrides))

const malformed = (value: string) => value as PaymentCreateRequest['price']

// ═══════════════════════════════════════════════════════════════
//  Payment amounts
// ═══════════════════════════════════════════════════════════════

describe('payment.create — amount format', () => {
	it('should send a valid request', async () => {
		await expectSent(pay({}))
	})

	it.each(['1,5', '-1', '1e3', '1.000000001', '', ' 1'])('should reject the malformed price %j', async (price) => {
		await expectRejected(pay({ price: malformed(price) }), 'price')
	})

	it('should reject a malformed paidPrice', async () => {
		await expectRejected(pay({ paidPrice: malformed('1,0') }), 'paidPrice')
	})

	it('should reject a malformed basket item price', async () => {
		await expectRejected(pay({ basketItems: [item('1.0'), item(malformed('0,5'))] }), 'basketItems[1].price')
	})

	it('should reject a malformed subMerchantPrice', async () => {
		await expectRejected(
			pay({ basketItems: [item('1.0', { subMerchantKey: 'k', subMerchantPrice: malformed('1e0') })] }),
			'basketItems[0].subMerchantPrice',
		)
	})

	it('should accept unformatted amounts as written ("1", "1.50")', async () => {
		await expectSent(pay({ price: '1', paidPrice: '1.50', basketItems: [item('1')] }))
	})

	it('should leave business rules to iyzico: mismatched totals, zero prices and any installment are sent', async () => {
		await expectSent(pay({ price: '0', paidPrice: '0', installment: 4, basketItems: [item('0.6'), item('0.3')] }))
	})
})

// ═══════════════════════════════════════════════════════════════
//  Every payment-creating method checks the same fields
// ═══════════════════════════════════════════════════════════════

const badPrice = { price: malformed('1,0') }

describe.each([
	['payment.create', (c: Iyzipay) => c.payment.create(buildPaymentRequest(badPrice))],
	['payment.createPreAuth', (c: Iyzipay) => c.payment.createPreAuth(buildPaymentRequest(badPrice))],
	['payment.threeds.initialize', (c: Iyzipay) => c.payment.threeds.initialize(buildThreeDSRequest(badPrice))],
	[
		'payment.threeds.initializePreAuth',
		(c: Iyzipay) => c.payment.threeds.initializePreAuth(buildThreeDSRequest(badPrice)),
	],
	[
		'payment.checkoutForm.initialize',
		(c: Iyzipay) => c.payment.checkoutForm.initialize(buildCheckoutFormRequest(badPrice)),
	],
	[
		'payment.checkoutForm.initializePreAuth',
		(c: Iyzipay) => c.payment.checkoutForm.initializePreAuth(buildCheckoutFormRequest(badPrice)),
	],
	[
		'payment.payWithIyzico.initialize',
		(c: Iyzipay) => c.payment.payWithIyzico.initialize(buildPayWithIyzicoRequest(badPrice)),
	],
])('%s — amount format', (_, call) => {
	it('should reject a malformed price before sending', async () => {
		await expectRejected(call, 'price')
	})
})

// ═══════════════════════════════════════════════════════════════
//  Single-amount methods
// ═══════════════════════════════════════════════════════════════

type Bad = PaymentCreateRequest['price']

describe.each([
	[
		'payment.createPostAuth',
		'paidPrice',
		(c: Iyzipay, v: Bad) => c.payment.createPostAuth({ paymentId: '1', paidPrice: v }),
	],
	[
		'payment.threeds.createV2',
		'paidPrice',
		(c: Iyzipay, v: Bad) =>
			c.payment.threeds.createV2({ paymentId: '1', paidPrice: v, basketId: 'B', currency: 'TRY' }),
	],
	['refund.create', 'price', (c: Iyzipay, v: Bad) => c.refund.create({ paymentTransactionId: '1', price: v })],
	[
		'refund.createAmountBased',
		'price',
		(c: Iyzipay, v: Bad) => c.refund.createAmountBased({ paymentId: '1', price: v }),
	],
	[
		'refund.createChargedFromMerchant',
		'price',
		(c: Iyzipay, v: Bad) => c.refund.createChargedFromMerchant({ paymentTransactionId: '1', price: v }),
	],
	['installment.query', 'price', (c: Iyzipay, v: Bad) => c.installment.query({ price: v })],
	['iyzilink.create', 'price', (c: Iyzipay, v: Bad) => c.iyzilink.create(buildIyzilinkCreateRequest({ price: v }))],
] as const)('%s — amount format', (_, field, call) => {
	it(`should reject a malformed ${field} before sending`, async () => {
		await expectRejected((c) => call(c, malformed('1,0')), field)
	})
})
