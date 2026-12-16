import type { Page } from 'playwright'
import { describe, expect, it } from 'vitest'
import { Iyzipay } from '../../src/client.js'
import { verifyFormInitSignature, verifyFormRetrieveSignature } from '../../src/index.js'
import { buildCheckoutFormRequest, buildPaymentCard, SANDBOX_OPTIONS } from '../helpers.js'
import { answerMock3ds, CALLBACK_URL, captureCallback, useBrowser } from './browser.js'

const sandbox = new Iyzipay(SANDBOX_OPTIONS)
const newPage = useBrowser()

/** Fills iyzico's hosted payment page with the sandbox test card and presses the pay button. */
async function payOnHostedPage(page: Page, { threeDS = false } = {}) {
	const card = buildPaymentCard()
	await page.locator('#ccname').fill(card.cardHolderName)
	await page.locator('#ccnumber').pressSequentially(card.cardNumber)
	await page.locator('#ccexp').pressSequentially(`${card.expireMonth}${card.expireYear.slice(2)}`)
	await page.locator('#cccvc').pressSequentially(card.cvc)
	if (threeDS) await page.locator('#iyz-checkbox-threeDS').check()
	await page.locator('#iyz-payment-button').click()
}

/** Opens a new checkout form, pays it in the browser, and returns the token and the callback fields. */
async function checkout(options: { threeDS?: boolean } = {}) {
	const init = await sandbox.payment.checkoutForm.initialize(buildCheckoutFormRequest({ callbackUrl: CALLBACK_URL }))
	expect(await verifyFormInitSignature(SANDBOX_OPTIONS.secretKey, init)).toBe(true)

	const page = await newPage()
	const callback = await captureCallback<{ token: string }>(page)
	await page.goto(init.paymentPageUrl)
	await payOnHostedPage(page, options)
	if (options.threeDS) await answerMock3ds(page)

	return { init, callback: await callback() }
}

// ═══════════════════════════════════════════════════════════════
//  Checkout Form — through iyzico's hosted payment page
// ═══════════════════════════════════════════════════════════════

describe('payment.checkoutForm.retrieve — browser', () => {
	it('should return a successful payment after the shopper pays on the hosted page', async () => {
		const { init, callback } = await checkout()

		expect(callback.token).toBe(init.token)

		const res = await sandbox.payment.checkoutForm.retrieve({ token: init.token })

		expect(res).toMatchObject({ token: init.token, paymentStatus: 'SUCCESS', fraudStatus: 1 })
		expect(res.paymentId).toBeTruthy()
		expect(await verifyFormRetrieveSignature(SANDBOX_OPTIONS.secretKey, res)).toBe(true)
	})

	it('should return a successful payment when the shopper picks 3D Secure', async () => {
		const { init, callback } = await checkout({ threeDS: true })

		expect(callback.token).toBe(init.token)

		const res = await sandbox.payment.checkoutForm.retrieve({ token: init.token })

		expect(res).toMatchObject({ token: init.token, paymentStatus: 'SUCCESS' })
		expect(await verifyFormRetrieveSignature(SANDBOX_OPTIONS.secretKey, res)).toBe(true)
	})
})
