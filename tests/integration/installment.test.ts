import { describe, expect, it } from 'vitest'
import { Iyzipay } from '../../src/client.js'
import { randomId, SANDBOX_OPTIONS } from '../helpers.js'

const sandbox = new Iyzipay(SANDBOX_OPTIONS)

// ═══════════════════════════════════════════════════════════════
//  Installment Query
// ═══════════════════════════════════════════════════════════════

describe('installment.query', () => {
	it('should return installment options for a given price and BIN', async () => {
		const res = await sandbox.installment.query({
			locale: 'tr',
			conversationId: randomId(),
			price: '100.0',
			binNumber: '552879',
		})

		expect(res.status).toBe('success')
		if (res.status === 'success') {
			expect(res.installmentDetails).toBeDefined()
			expect(res.installmentDetails.length).toBeGreaterThan(0)

			const detail = res.installmentDetails[0]!
			expect(detail.binNumber).toBeTruthy()
			expect(detail.cardType).toBeTruthy()
			expect(detail.cardAssociation).toBeTruthy()
			expect(detail.bankName).toBeTruthy()
			expect(detail.force3ds).toBeOneOf([0, 1])
			expect(detail.forceCvc).toBeOneOf([0, 1])

			expect(detail.installmentPrices.length).toBeGreaterThan(0)
			for (const price of detail.installmentPrices) {
				expect(price.installmentNumber).toBeGreaterThanOrEqual(1)
				expect(price.totalPrice).toBeGreaterThan(0)
				expect(price.installmentPrice).toBeGreaterThan(0)
			}
		}
	})

	it('should return installment options without a BIN (all banks)', async () => {
		const res = await sandbox.installment.query({
			locale: 'tr',
			conversationId: randomId(),
			price: '100.0',
		})

		expect(res.status).toBe('success')
		if (res.status === 'success') {
			// Without BIN, should return options for multiple banks
			expect(res.installmentDetails.length).toBeGreaterThan(1)
		}
	})

	it('should echo conversationId back in response', async () => {
		const convId = `inst-${randomId()}`
		const res = await sandbox.installment.query({
			conversationId: convId,
			price: '50.0',
			binNumber: '552879',
		})

		expect(res.conversationId).toBe(convId)
	})
})

// Ported from iyzipay-dotnet @ 1e32b0d, Iyzipay.Tests/Functional/InstallmentTest.cs (Should_Retrieve_Installments_With_Commercial_OneAsync)
describe('installment.query — commercial card', () => {
	it('should return installments for a commercial card BIN', async () => {
		const res = await sandbox.installment.query({
			locale: 'tr',
			conversationId: '123456789',
			binNumber: '552659',
			price: '100',
		})

		expect(res.status).toBe('success')
		if (res.status === 'success') {
			expect(res.conversationId).toBe('123456789')
			const detail = res.installmentDetails[0]!
			expect(detail.binNumber).toBe('552659')
			expect(detail.price).toBe(100)
			expect(detail.cardType).toBe('CREDIT_CARD')
			expect(detail.cardAssociation).toBe('MASTER_CARD')
			expect(detail.cardFamilyName).toBe('World')
			expect(detail.commercial).toBe(1)
			const first = detail.installmentPrices[0]!
			expect(first.installmentNumber).toBe(1)
			expect(first.installmentPrice).toBeGreaterThan(0)
			expect(first.totalPrice).toBeGreaterThan(0)
		}
	})
})
