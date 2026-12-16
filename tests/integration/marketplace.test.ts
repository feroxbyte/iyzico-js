import { describe, expect, it } from 'vitest'
import { Iyzipay } from '../../src/client.js'
import {
	buildLimitedCompanySubMerchantRequest,
	buildMarketplacePaymentRequest,
	buildPersonalSubMerchantRequest,
	randomId,
	SANDBOX_OPTIONS,
} from '../helpers.js'

const sandbox = new Iyzipay(SANDBOX_OPTIONS)

// iyzico has no endpoint to delete a sub-merchant, so every one created here stays in the shared
// sandbox. The file creates two (one of each type) and the later tests share the personal one.
let subMerchantKey: string
let subMerchantExternalId: string

// ═══════════════════════════════════════════════════════════════
//  Sub-Merchant Create
// ═══════════════════════════════════════════════════════════════

describe('marketplace.subMerchant.create', () => {
	it('should create a personal sub-merchant', async () => {
		const externalId = `sub-${randomId()}`
		const res = await sandbox.marketplace.subMerchant.create(
			buildPersonalSubMerchantRequest({ subMerchantExternalId: externalId }),
		)

		expect(res.subMerchantKey).toBeTruthy()
		subMerchantKey = res.subMerchantKey
		subMerchantExternalId = externalId
	})

	it('should create a limited company sub-merchant', async () => {
		const res = await sandbox.marketplace.subMerchant.create(buildLimitedCompanySubMerchantRequest())

		expect(res.subMerchantKey).toBeTruthy()
	})
})

// ═══════════════════════════════════════════════════════════════
//  Sub-Merchant Retrieve
// ═══════════════════════════════════════════════════════════════

describe('marketplace.subMerchant.retrieve', () => {
	it('should retrieve a sub-merchant by externalId', async () => {
		expect(subMerchantKey, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.marketplace.subMerchant.retrieve({ subMerchantExternalId })

		expect(res.subMerchantKey).toBe(subMerchantKey)
		expect(res.subMerchantExternalId).toBe(subMerchantExternalId)
		expect(res.email).toBe('sub@merchant.com')
	})
})

// ═══════════════════════════════════════════════════════════════
//  Item Payout Update
// ═══════════════════════════════════════════════════════════════

describe('marketplace.subMerchant.updatePayoutItem', () => {
	it('should update the payout amount on a payment item', async () => {
		expect(subMerchantKey, 'set by an earlier test in this file').toBeTruthy()
		const paymentRes = await sandbox.payment.create(buildMarketplacePaymentRequest(subMerchantKey))

		// Update the payout amount on the first item
		const firstItem = paymentRes.itemTransactions[0]!
		const updateRes = await sandbox.marketplace.subMerchant.updatePayoutItem({
			paymentTransactionId: firstItem.paymentTransactionId,
			subMerchantKey,
			subMerchantPrice: 0.29,
		})

		expect(updateRes.paymentTransactionId).toBe(firstItem.paymentTransactionId)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Approval
// ═══════════════════════════════════════════════════════════════

describe('marketplace.approval.approve', () => {
	it('should approve a payment item', async () => {
		expect(subMerchantKey, 'set by an earlier test in this file').toBeTruthy()
		const paymentRes = await sandbox.payment.create(buildMarketplacePaymentRequest(subMerchantKey))

		const firstItem = paymentRes.itemTransactions[0]!
		const approvalRes = await sandbox.marketplace.approval.approve({
			paymentTransactionId: firstItem.paymentTransactionId,
		})

		expect(approvalRes.paymentTransactionId).toBe(firstItem.paymentTransactionId)
	})
})

describe('marketplace.approval.disapprove', () => {
	it('should disapprove a previously approved payment item', async () => {
		expect(subMerchantKey, 'set by an earlier test in this file').toBeTruthy()
		const paymentRes = await sandbox.payment.create(buildMarketplacePaymentRequest(subMerchantKey))

		const firstItem = paymentRes.itemTransactions[0]!

		// Approve first
		const approvalRes = await sandbox.marketplace.approval.approve({
			paymentTransactionId: firstItem.paymentTransactionId,
		})
		expect(approvalRes.paymentTransactionId).toBe(firstItem.paymentTransactionId)

		// Then disapprove
		const disapprovalRes = await sandbox.marketplace.approval.disapprove({
			paymentTransactionId: firstItem.paymentTransactionId,
		})

		expect(disapprovalRes.paymentTransactionId).toBe(firstItem.paymentTransactionId)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Sub-Merchant Update
// ═══════════════════════════════════════════════════════════════

describe('marketplace.subMerchant.update', () => {
	// Last in the file: it changes the shared sub-merchant's email, which the retrieve test checks.
	it('should update an existing sub-merchant', async () => {
		expect(subMerchantKey, 'set by an earlier test in this file').toBeTruthy()

		await expect(
			sandbox.marketplace.subMerchant.update({
				subMerchantKey,
				name: 'Updated Store Name',
				email: 'updated@merchant.com',
				gsmNumber: '+905350000000',
				address: 'Updated Address, Kadikoy, Istanbul',
				iban: 'TR180006200119000006672315',
				contactName: 'John',
				contactSurname: 'Doe',
				identityNumber: '74300864791',
			}),
		).resolves.toMatchObject({ status: 'success' })
	})
})
