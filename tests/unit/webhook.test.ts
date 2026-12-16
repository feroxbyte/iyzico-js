import { describe, expect, it } from 'vitest'
import { generateWebhookTestSignature, verifyWebhookSignature } from '../../src/lib/webhook.js'
import type { WebhookDirectPayload, WebhookHppPayload, WebhookSubscriptionPayload } from '../../src/types/webhook.js'
import { createMockClient, mockErrorResponse, mockSuccessResponse, expectApiError } from '../test-utils.js'

const SECRET_KEY = 'sandbox-qaIiLIxhjMgx3LSKIVvp6j17NunHOFtD'

const directPayload: WebhookDirectPayload = {
	paymentId: 'pay123',
	paymentConversationId: 'conv456',
	status: 'SUCCESS',
	iyziEventType: 'CREDIT_PAYMENT_AUTH',
	merchantId: 'M1',
}

const hppPayload: WebhookHppPayload = {
	iyziPaymentId: 'pay789',
	token: 'tok_abc',
	paymentConversationId: 'conv012',
	status: 'SUCCESS',
	iyziEventType: 'CREDIT_PAYMENT_AUTH',
	merchantId: 'M1',
}

const subscriptionPayload: WebhookSubscriptionPayload = {
	subscriptionReferenceCode: 'sub123',
	orderReferenceCode: 'ord456',
	customerReferenceCode: 'cust789',
	iyziEventType: 'subscription.order.success',
}

const MERCHANT_ID = 'merchant123'

// ═══════════════════════════════════════════════════════════════
//  Direct webhook (Non-3DS / 3DS)
// ═══════════════════════════════════════════════════════════════

describe('verifyWebhookSignature — direct payload', () => {
	it('should verify a valid signature', async () => {
		const sig = await generateWebhookTestSignature(SECRET_KEY, directPayload)
		const valid = await verifyWebhookSignature(SECRET_KEY, directPayload, sig)
		expect(valid).toBe(true)
	})

	it('should reject a tampered signature', async () => {
		const valid = await verifyWebhookSignature(
			SECRET_KEY,
			directPayload,
			'0000000000000000000000000000000000000000000000000000000000000000',
		)
		expect(valid).toBe(false)
	})
})

// ═══════════════════════════════════════════════════════════════
//  HPP webhook (Checkout Form / Pay with iyzico)
// ═══════════════════════════════════════════════════════════════

describe('verifyWebhookSignature — HPP payload', () => {
	it('should verify a valid signature', async () => {
		const sig = await generateWebhookTestSignature(SECRET_KEY, hppPayload)
		const valid = await verifyWebhookSignature(SECRET_KEY, hppPayload, sig)
		expect(valid).toBe(true)
	})

	it('should reject a tampered signature', async () => {
		const valid = await verifyWebhookSignature(
			SECRET_KEY,
			hppPayload,
			'0000000000000000000000000000000000000000000000000000000000000000',
		)
		expect(valid).toBe(false)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Subscription webhook
// ═══════════════════════════════════════════════════════════════

describe('verifyWebhookSignature — subscription payload', () => {
	it('should verify a valid signature with merchantId', async () => {
		const sig = await generateWebhookTestSignature(SECRET_KEY, subscriptionPayload, MERCHANT_ID)
		const valid = await verifyWebhookSignature(SECRET_KEY, subscriptionPayload, sig, MERCHANT_ID)
		expect(valid).toBe(true)
	})

	it('should return false when merchantId is missing', async () => {
		const sig = await generateWebhookTestSignature(SECRET_KEY, subscriptionPayload, MERCHANT_ID)
		const valid = await verifyWebhookSignature(SECRET_KEY, subscriptionPayload, sig)
		expect(valid).toBe(false)
	})

	it('should return false when merchantId is wrong', async () => {
		const sig = await generateWebhookTestSignature(SECRET_KEY, subscriptionPayload, MERCHANT_ID)
		const valid = await verifyWebhookSignature(SECRET_KEY, subscriptionPayload, sig, 'wrongMerchant')
		expect(valid).toBe(false)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Auto-detection
// ═══════════════════════════════════════════════════════════════

describe('verifyWebhookSignature — payload detection', () => {
	it('should detect direct format (no token, no subscriptionReferenceCode)', async () => {
		const sig = await generateWebhookTestSignature(SECRET_KEY, directPayload)
		expect(await verifyWebhookSignature(SECRET_KEY, directPayload, sig)).toBe(true)
		// Should NOT verify as HPP
		expect(await verifyWebhookSignature(SECRET_KEY, hppPayload, sig)).toBe(false)
	})

	it('should detect HPP format (has token)', async () => {
		const sig = await generateWebhookTestSignature(SECRET_KEY, hppPayload)
		expect(await verifyWebhookSignature(SECRET_KEY, hppPayload, sig)).toBe(true)
		// Should NOT verify as direct
		expect(await verifyWebhookSignature(SECRET_KEY, directPayload, sig)).toBe(false)
	})

	it('should detect subscription format (has subscriptionReferenceCode)', async () => {
		const sig = await generateWebhookTestSignature(SECRET_KEY, subscriptionPayload, MERCHANT_ID)
		expect(await verifyWebhookSignature(SECRET_KEY, subscriptionPayload, sig, MERCHANT_ID)).toBe(true)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Edge cases
// ═══════════════════════════════════════════════════════════════

describe('verifyWebhookSignature + generateWebhookTestSignature — edge cases', () => {
	it('should return false for empty signature', async () => {
		const valid = await verifyWebhookSignature(SECRET_KEY, directPayload, '')
		expect(valid).toBe(false)
	})

	it('should return empty string from generateWebhookTestSignature for subscription without merchantId', async () => {
		const sig = await generateWebhookTestSignature(SECRET_KEY, subscriptionPayload)
		expect(sig).toBe('')
	})
})

// ═══════════════════════════════════════════════════════════════
//  Round-trip: generate → verify
// ═══════════════════════════════════════════════════════════════

describe('generateWebhookTestSignature + verifyWebhookSignature — round trip', () => {
	it('should round-trip direct payload', async () => {
		const sig = await generateWebhookTestSignature(SECRET_KEY, directPayload)
		expect(await verifyWebhookSignature(SECRET_KEY, directPayload, sig)).toBe(true)
	})

	it('should round-trip HPP payload', async () => {
		const sig = await generateWebhookTestSignature(SECRET_KEY, hppPayload)
		expect(await verifyWebhookSignature(SECRET_KEY, hppPayload, sig)).toBe(true)
	})

	it('should round-trip subscription payload', async () => {
		const sig = await generateWebhookTestSignature(SECRET_KEY, subscriptionPayload, MERCHANT_ID)
		expect(await verifyWebhookSignature(SECRET_KEY, subscriptionPayload, sig, MERCHANT_ID)).toBe(true)
	})
})

// ═══════════════════════════════════════════════════════════════
//  webhook.updateUrl
//  Unit-tested only: the shared sandbox account must not have its webhook URL changed.
// ═══════════════════════════════════════════════════════════════

describe('webhook.updateUrl', () => {
	it('should POST the webhook URL to /payment/notification/update', async () => {
		const { client, lastUrl, lastMethod, lastBody } = createMockClient(
			mockSuccessResponse({ merchantNotificationUpdateStatus: 'UPDATED' }),
		)

		await client.webhook.updateUrl({
			locale: 'tr',
			conversationId: '1',
			webhookUrl: 'https://shop.example.com/hook',
		})

		expect(lastUrl()).toBe('https://sandbox-api.iyzipay.com/payment/notification/update')
		expect(lastMethod()).toBe('POST')
		expect(lastBody()).toEqual({ locale: 'tr', conversationId: '1', webhookUrl: 'https://shop.example.com/hook' })
	})

	it('should return the update status on success', async () => {
		const { client } = createMockClient(mockSuccessResponse({ merchantNotificationUpdateStatus: 'UPDATED' }))
		const res = await client.webhook.updateUrl({ webhookUrl: 'https://shop.example.com/hook' })

		expect(res.merchantNotificationUpdateStatus).toBe('UPDATED')
	})

	it('should throw IyzipayApiError on failure', async () => {
		const { client } = createMockClient(mockErrorResponse({ errorCode: '1000', errorMessage: 'Invalid url' }))
		const res = await expectApiError(client.webhook.updateUrl({ webhookUrl: 'not-a-url' }))

		expect(res.errorCode).toBe('1000')
	})
})
