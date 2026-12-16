import { describe, expect, it } from 'vitest'
import { Iyzipay } from '../../src/client.js'
import { verifyCallbackSignature, verifyPaymentSignature } from '../../src/index.js'
import { buildThreeDSRequest, SANDBOX_OPTIONS } from '../helpers.js'
import { expectApiError } from '../test-utils.js'
import { answerMock3ds, CALLBACK_URL, captureCallback, useBrowser } from './browser.js'

const sandbox = new Iyzipay(SANDBOX_OPTIONS)
const newPage = useBrowser()

/** The fields iyzico posts to the merchant's callbackUrl after the bank step. */
type ThreeDSCallback = Parameters<typeof verifyCallbackSignature>[1] & Record<string, string>

/** Starts a 3DS payment, opens the bank page iyzico returns, answers it, and returns the callback fields. */
async function payThroughBank(options: { cancel?: boolean } = {}) {
	const request = buildThreeDSRequest({ callbackUrl: CALLBACK_URL })
	const init = await sandbox.payment.threeds.initialize(request)

	const page = await newPage()
	const callback = await captureCallback<ThreeDSCallback>(page)
	await page.setContent(atob(init.threeDSHtmlContent))
	await answerMock3ds(page, options)

	return { request, init, callback: await callback() }
}

/** The auth response has no payment status; `payment.retrieve` confirms the payment went through. */
async function expectPaid(paymentId: string) {
	const payment = await sandbox.payment.retrieve({ paymentId })
	expect(payment.paymentStatus).toBe('SUCCESS')
}

// ═══════════════════════════════════════════════════════════════
//  3DS — through the sandbox bank page
// ═══════════════════════════════════════════════════════════════

describe('payment.threeds.create — browser', () => {
	it('should complete a payment after the shopper enters the SMS code', async () => {
		const { init, callback } = await payThroughBank()

		expect(callback).toMatchObject({ status: 'success', paymentId: init.paymentId, mdStatus: '1' })
		expect(await verifyCallbackSignature(SANDBOX_OPTIONS.secretKey, callback)).toBe(true)

		const res = await sandbox.payment.threeds.create({
			paymentId: callback.paymentId,
			conversationData: callback.conversationData,
		})

		expect(res).toMatchObject({ paymentId: init.paymentId, phase: 'AUTH', fraudStatus: 1 })
		expect(await verifyPaymentSignature(SANDBOX_OPTIONS.secretKey, res)).toBe(true)
		await expectPaid(init.paymentId)
	})

	it('should report a failure in the callback when the shopper cancels at the bank', async () => {
		const { init, callback } = await payThroughBank({ cancel: true })

		// iyzico sends an empty paymentId when the bank step is abandoned
		expect(callback).toMatchObject({ status: 'failure', paymentId: '' })
		expect(callback.mdStatus).not.toBe('1')
		expect(await verifyCallbackSignature(SANDBOX_OPTIONS.secretKey, callback)).toBe(true)

		const error = await expectApiError(sandbox.payment.threeds.create({ paymentId: init.paymentId }))
		expect(error.errorCode).toBeTruthy()
	})
})

describe('payment.threeds.createV2 — browser', () => {
	it('should complete a payment with the amounts from the initialize request', async () => {
		const { request, init, callback } = await payThroughBank()
		expect(callback.status).toBe('success')

		const res = await sandbox.payment.threeds.createV2({
			paymentId: callback.paymentId,
			paidPrice: request.paidPrice,
			basketId: request.basketId!,
			currency: request.currency!,
		})

		expect(res).toMatchObject({ paymentId: init.paymentId, phase: 'AUTH', fraudStatus: 1 })
		expect(await verifyPaymentSignature(SANDBOX_OPTIONS.secretKey, res)).toBe(true)
		await expectPaid(init.paymentId)
	})
})
