import { afterAll, describe, expect, it, onTestFailed } from 'vitest'
import { Iyzipay } from '../../src/client.js'
import { randomId, SANDBOX_OPTIONS } from '../helpers.js'
import { expectApiError } from '../test-utils.js'

const sandbox = new Iyzipay(SANDBOX_OPTIONS)

// Shared state across the chained test lifecycle.
// Tests within each `describe` run sequentially, so later tests
// can rely on reference codes created by earlier ones.
let productReferenceCode: string
let pricingPlanReferenceCode: string
let upgradePlanReferenceCode: string
let subscriptionReferenceCode: string
let customerReferenceCode: string

let upgraded = false
let canceled = false

// Deletes what iyzico allows, also when a test failed partway. Once a subscription is upgraded, the old
// one is left UPGRADED: iyzico refuses to cancel it (201403), so its plan and product can't be deleted
// (201053), and a customer that had a subscription can't be deleted either. Those stay in the sandbox.
afterAll(async () => {
	if (subscriptionReferenceCode && !canceled) await sandbox.subscription.cancel(subscriptionReferenceCode)
	if (upgradePlanReferenceCode) await sandbox.subscription.pricingPlan.delete(upgradePlanReferenceCode)
	if (upgraded) return
	if (pricingPlanReferenceCode) await sandbox.subscription.pricingPlan.delete(pricingPlanReferenceCode)
	if (productReferenceCode) await sandbox.subscription.product.delete(productReferenceCode)
})

// ═══════════════════════════════════════════════════════════════
//  Product CRUD
// ═══════════════════════════════════════════════════════════════

describe('subscription.product', () => {
	it('should create a subscription product', async () => {
		const res = await sandbox.subscription.product.create({
			locale: 'tr',
			conversationId: randomId(),
			name: `Integration Test Product ${randomId()}`,
			description: 'Created by integration tests',
		})

		expect(res.referenceCode).toBeTruthy()
		expect(res.name).toContain('Integration Test Product')
		productReferenceCode = res.referenceCode
	})

	it('should retrieve the created product', async () => {
		expect(productReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.product.retrieve(productReferenceCode)

		expect(res.referenceCode).toBe(productReferenceCode)
		expect(res.name).toContain('Integration Test Product')
		expect(res.status).toBeTruthy()
	})

	it('should update the product name', async () => {
		expect(productReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		// Use a unique name to avoid "Ürün zaten var" (product already exists) error
		const res = await sandbox.subscription.product.update(productReferenceCode, {
			locale: 'tr',
			conversationId: randomId(),
			name: `Updated Product ${randomId()}`,
			description: 'Updated by integration tests',
		})

		expect(res.name).toContain('Updated Product')
	})

	it('should list products with pagination', async () => {
		expect(productReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.product.list({ page: 1, count: 10 })

		expect(res.totalCount).toBeGreaterThanOrEqual(1)
		expect(res.items.length).toBeGreaterThanOrEqual(1)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Pricing Plan CRUD
// ═══════════════════════════════════════════════════════════════

describe('subscription.pricingPlan', () => {
	it('should create a pricing plan under the product', async () => {
		expect(productReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.pricingPlan.create(productReferenceCode, {
			locale: 'tr',
			conversationId: randomId(),
			name: 'Monthly Basic Plan',
			price: 9.99,
			currencyCode: 'TRY',
			paymentInterval: 'MONTHLY',
			paymentIntervalCount: 1,
			planPaymentType: 'RECURRING',
			recurrenceCount: 12,
			trialPeriodDays: 0,
		})

		expect(res.referenceCode).toBeTruthy()
		expect(res.name).toBe('Monthly Basic Plan')
		expect(res.price).toBe(9.99)
		expect(res.paymentInterval).toBe('MONTHLY')
		pricingPlanReferenceCode = res.referenceCode
	})

	it('should create a second plan for upgrade testing', async () => {
		expect(productReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.pricingPlan.create(productReferenceCode, {
			locale: 'tr',
			conversationId: randomId(),
			name: 'Monthly Premium Plan',
			price: 19.99,
			currencyCode: 'TRY',
			paymentInterval: 'MONTHLY',
			paymentIntervalCount: 1,
			planPaymentType: 'RECURRING',
			recurrenceCount: 12,
			trialPeriodDays: 0,
		})

		upgradePlanReferenceCode = res.referenceCode
	})

	it('should retrieve the created pricing plan', async () => {
		expect(pricingPlanReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.pricingPlan.retrieve(pricingPlanReferenceCode)

		expect(res.referenceCode).toBe(pricingPlanReferenceCode)
		expect(res.name).toBe('Monthly Basic Plan')
		expect(res.productReferenceCode).toBe(productReferenceCode)
	})

	it('should update the pricing plan name', async () => {
		expect(pricingPlanReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.pricingPlan.update(pricingPlanReferenceCode, {
			locale: 'tr',
			conversationId: randomId(),
			name: 'Updated Basic Plan',
			trialPeriodDays: 7,
		})

		expect(res.name).toBe('Updated Basic Plan')
	})

	it('should list pricing plans for the product', async () => {
		expect(productReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.pricingPlan.list(productReferenceCode, { page: 1, count: 10 })

		expect(res.totalCount).toBeGreaterThanOrEqual(2)
		expect(res.items.length).toBeGreaterThanOrEqual(2)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Subscription Initialize (NON-3DS)
// ═══════════════════════════════════════════════════════════════

describe('subscription.initialize', () => {
	it('should initialize a subscription with a new customer (NON-3DS)', async () => {
		expect(pricingPlanReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.initialize({
			locale: 'tr',
			conversationId: randomId(),
			pricingPlanReferenceCode,
			subscriptionInitialStatus: 'ACTIVE',
			paymentCard: {
				cardHolderName: 'John Doe',
				cardNumber: '5528790000000008',
				expireYear: '2030',
				expireMonth: '12',
				cvc: '123',
			},
			customer: {
				name: 'John',
				surname: 'Doe',
				email: `sub${Date.now()}@email.com`,
				gsmNumber: '+905555555555',
				identityNumber: '74300864791',
				billingAddress: {
					address: 'Nidakule Goztepe, Merdivenkoy Mah. Bora Sok. No:1',
					zipCode: '34732',
					contactName: 'John Doe',
					city: 'Istanbul',
					country: 'Turkey',
				},
			},
		})

		expect(res.referenceCode).toBeTruthy()
		expect(res.parentReferenceCode).toBeTruthy()
		expect(res.pricingPlanReferenceCode).toBe(pricingPlanReferenceCode)
		expect(res.customerReferenceCode).toBeTruthy()
		expect(res.subscriptionStatus).toBe('ACTIVE')
		expect(res.createdDate).toBeGreaterThan(0)
		expect(res.startDate).toBeGreaterThan(0)
		subscriptionReferenceCode = res.referenceCode
		customerReferenceCode = res.customerReferenceCode
	})
})

// ═══════════════════════════════════════════════════════════════
//  Subscription Initialize (Checkout Form)
// ═══════════════════════════════════════════════════════════════

describe('subscription.initializeWithCf', () => {
	it('should return checkout form content and token', async () => {
		expect(pricingPlanReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.initializeWithCf({
			locale: 'tr',
			conversationId: randomId(),
			pricingPlanReferenceCode,
			subscriptionInitialStatus: 'ACTIVE',
			callbackUrl: 'https://merchant.com/subscription/callback',
			customer: {
				name: 'Jane',
				surname: 'Doe',
				email: `checkout${Date.now()}@email.com`,
				gsmNumber: '+905555555555',
				identityNumber: '74300864791',
				billingAddress: {
					address: 'Nidakule Goztepe, Merdivenkoy Mah. Bora Sok. No:1',
					zipCode: '34732',
					contactName: 'Jane Doe',
					city: 'Istanbul',
					country: 'Turkey',
				},
			},
		})

		expect(res.token || res.checkoutFormContent).toBeTruthy()
	})
})

// ═══════════════════════════════════════════════════════════════
//  Subscription Queries
// ═══════════════════════════════════════════════════════════════

describe('subscription.retrieve', () => {
	it('should retrieve a subscription by reference code', async () => {
		expect(subscriptionReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.retrieve(subscriptionReferenceCode)

		expect(res.referenceCode).toBeTruthy()
	})
})

describe('subscription.search', () => {
	it('should search subscriptions with filters', async () => {
		expect(subscriptionReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.search({
			subscriptionReferenceCode,
			page: 1,
			count: 10,
		})

		expect(res).toBeTruthy()
	})
})

// ═══════════════════════════════════════════════════════════════
//  Customer — ported from iyzipay-dotnet @ 1e32b0d,
//  Iyzipay.Tests/Functional/SubscriptionTest.cs
//  (Should_Retrieve_Customer, Should_Update_Customer, Should_RetrieveAll_Customer)
// ═══════════════════════════════════════════════════════════════

describe('subscription.customer', () => {
	it('should create a standalone customer, then delete it', async () => {
		const created = await sandbox.subscription.customer.create({
			locale: 'tr',
			conversationId: randomId(),
			name: 'Jane',
			surname: 'Doe',
			email: `cust${Date.now()}@email.com`,
			gsmNumber: '+905555555555',
			identityNumber: '74300864791',
			billingAddress: {
				contactName: 'Jane Doe',
				city: 'Istanbul',
				country: 'Turkey',
				address: 'Nidakule Goztepe, Merdivenkoy Mah. Bora Sok. No:1',
				zipCode: '34742',
			},
		})

		expect(created.referenceCode).toBeTruthy()
		expect(created.name).toBe('Jane')
		expect(created.status).toBe('ACTIVE')

		await expect(sandbox.subscription.customer.delete(created.referenceCode)).resolves.toBeUndefined()

		const after = await expectApiError(sandbox.subscription.customer.retrieve(created.referenceCode))
		expect(after.errorCode).toBeTruthy()
	})

	it('should retrieve the customer created by subscription.initialize', async () => {
		expect(customerReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.customer.retrieve(customerReferenceCode)

		expect(res.referenceCode).toBe(customerReferenceCode)
		expect(res.name).toBe('John')
		expect(res.surname).toBe('Doe')
		expect(res.email).toMatch(/^sub\d+@email\.com$/)
		expect(res.createdDate).toBeGreaterThan(0)
	})

	it('should update the customer name and keep the reference code', async () => {
		expect(customerReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.customer.update(customerReferenceCode, { name: 'Jane' })

		expect(res.referenceCode).toBe(customerReferenceCode)
		expect(res.name).toBe('Jane')
		expect(res.surname).toBe('Doe')
	})

	it('should list customers with pagination', async () => {
		const res = await sandbox.subscription.customer.list({ page: 1, count: 10 })

		expect(res.totalCount).toBeGreaterThan(0)
		expect(res.items.length).toBeGreaterThan(0)
		expect(res.items.length).toBeLessThanOrEqual(10)
	})
})

// ═══════════════════════════════════════════════════════════════
//  Card Update (Checkout Form)
//  NOTE: Must run while the customer still has an ACTIVE sub.
// ═══════════════════════════════════════════════════════════════

describe('subscription.initializeCardUpdate', () => {
	it('should return a card update checkout form', async () => {
		expect(customerReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.initializeCardUpdate({
			locale: 'tr',
			conversationId: randomId(),
			callbackUrl: 'https://merchant.com/card-update/callback',
			customerReferenceCode,
		})

		expect(res.token || res.checkoutFormContent).toBeTruthy()
	})
})

describe('subscription.initializeCardUpdateWithSubscription', () => {
	it('should return a card update checkout form for one subscription', async () => {
		expect(subscriptionReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.initializeCardUpdateWithSubscription({
			locale: 'tr',
			conversationId: randomId(),
			callbackUrl: 'https://merchant.com/card-update/callback',
			subscriptionReferenceCode,
		})

		expect(res.token).toBeTruthy()
		expect(res.checkoutFormContent).toBeTruthy()
	})
})

// ═══════════════════════════════════════════════════════════════
//  Subscription Lifecycle (upgrade → cancel)
//  NOTE: We upgrade first while the subscription is ACTIVE,
//  then cancel. Re-activating a canceled subscription is not
//  reliably supported in the sandbox.
// ═══════════════════════════════════════════════════════════════

describe('subscription.upgrade', () => {
	it('should upgrade a subscription to a different plan', async () => {
		expect(subscriptionReferenceCode, 'set by an earlier test in this file').toBeTruthy()
		expect(upgradePlanReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.subscription.upgrade(subscriptionReferenceCode, {
			locale: 'tr',
			conversationId: randomId(),
			newPricingPlanReferenceCode: upgradePlanReferenceCode,
			upgradePeriod: 'NOW',
		})

		expect(res.referenceCode).toBeTruthy()
		// After upgrade, the new subscription has the new plan
		subscriptionReferenceCode = res.referenceCode
		upgraded = true
	})
})

describe('subscription.cancel', () => {
	it('should cancel a subscription', async () => {
		expect(subscriptionReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		await expect(sandbox.subscription.cancel(subscriptionReferenceCode)).resolves.toBeUndefined()
		canceled = true
	})
})

// ═══════════════════════════════════════════════════════════════
//  Delete — plans first, then the product
// ═══════════════════════════════════════════════════════════════

describe('subscription.pricingPlan.delete + subscription.product.delete', () => {
	it('should delete a pricing plan, then its product', async () => {
		const product = await sandbox.subscription.product.create({ name: `Delete Test Product ${randomId()}` })
		const plan = await sandbox.subscription.pricingPlan.create(product.referenceCode, {
			name: 'Delete Test Plan',
			price: 10,
			currencyCode: 'TRY',
			paymentInterval: 'MONTHLY',
			paymentIntervalCount: 1,
			planPaymentType: 'RECURRING',
		})
		// The test deletes both itself; this only runs if it fails first
		onTestFailed(async () => {
			await sandbox.subscription.pricingPlan.delete(plan.referenceCode).catch(() => {})
			await sandbox.subscription.product.delete(product.referenceCode).catch(() => {})
		})

		await expect(sandbox.subscription.pricingPlan.delete(plan.referenceCode)).resolves.toBeUndefined()
		await expectApiError(sandbox.subscription.pricingPlan.retrieve(plan.referenceCode))

		await expect(sandbox.subscription.product.delete(product.referenceCode)).resolves.toBeUndefined()
		await expectApiError(sandbox.subscription.product.retrieve(product.referenceCode))
	})

	it('should refuse to delete a pricing plan that has subscriptions', async () => {
		expect(pricingPlanReferenceCode, 'set by an earlier test in this file').toBeTruthy()

		const res = await expectApiError(sandbox.subscription.pricingPlan.delete(pricingPlanReferenceCode))

		// "Ödeme planı silinmek için uygun değil." (plan is not eligible for deletion)
		expect(res.errorCode).toBe('201053')
	})
})
