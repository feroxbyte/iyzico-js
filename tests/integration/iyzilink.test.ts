import { afterAll, describe, expect, it } from 'vitest'
import { Iyzipay } from '../../src/client.js'
import { buildIyzilinkCreateRequest, randomId, SANDBOX_OPTIONS } from '../helpers.js'

const sandbox = new Iyzipay(SANDBOX_OPTIONS)

// Shared state for chained lifecycle tests
let productToken: string
let deleted = false

// The last test deletes the link; if an earlier one failed, delete it here instead.
afterAll(async () => {
	if (productToken && !deleted) await sandbox.iyzilink.delete(productToken)
})

// ═══════════════════════════════════════════════════════════════
//  iyzilink CRUD
// ═══════════════════════════════════════════════════════════════

describe('iyzilink.create', () => {
	it('should create an iyzilink product', async () => {
		const res = await sandbox.iyzilink.create(buildIyzilinkCreateRequest())

		expect(res.token).toBeTruthy()
		expect(res.url).toBeTruthy()
		expect(res.imageUrl).toBeTruthy()
		productToken = res.token
	})
})

describe('iyzilink.list', () => {
	it('should list iyzilink products', async () => {
		const res = await sandbox.iyzilink.list({
			locale: 'tr',
			conversationId: randomId(),
			page: 1,
			count: 10,
		})

		expect(res.items).toBeDefined()
		expect(Array.isArray(res.items)).toBe(true)
		expect(res.totalCount).toBeGreaterThanOrEqual(0)
	})
})

describe('iyzilink.retrieve', () => {
	it('should retrieve the created iyzilink product', async () => {
		expect(productToken, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.iyzilink.retrieve(productToken, {
			locale: 'tr',
			conversationId: randomId(),
		})

		expect(res.token).toBe(productToken)
		expect(res.name).toBeTruthy()
		expect(res.price).toBeGreaterThan(0)
	})
})

describe('iyzilink.update', () => {
	it('should update the iyzilink product', async () => {
		expect(productToken, 'set by an earlier test in this file').toBeTruthy()

		const res = await sandbox.iyzilink.update(productToken, {
			locale: 'tr',
			conversationId: randomId(),
			name: `Updated Widget ${randomId()}`,
			description: 'Updated by integration tests',
			price: '150.0',
			currencyCode: 'TRY',
		})

		expect(res.token).toBeTruthy()
		expect(res.url).toBeTruthy()
	})
})

describe('iyzilink.updateStatus', () => {
	it('should update iyzilink product status to PASSIVE', async () => {
		expect(productToken, 'set by an earlier test in this file').toBeTruthy()

		await expect(
			sandbox.iyzilink.updateStatus(productToken, 'PASSIVE', {
				locale: 'tr',
				conversationId: randomId(),
			}),
		).resolves.toBeUndefined()
	})
})

describe('iyzilink.delete', () => {
	it('should delete the iyzilink product', async () => {
		expect(productToken, 'set by an earlier test in this file').toBeTruthy()

		await expect(
			sandbox.iyzilink.delete(productToken, {
				locale: 'tr',
				conversationId: randomId(),
			}),
		).resolves.toBeUndefined()
		deleted = true
	})
})
