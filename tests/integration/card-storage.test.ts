import { describe, expect, it, onTestFailed, onTestFinished } from 'vitest'
import { Iyzipay } from '../../src/client.js'
import { buildCardStorageCard, randomId, SANDBOX_OPTIONS } from '../helpers.js'
import { expectApiError } from '../test-utils.js'

const sandbox = new Iyzipay(SANDBOX_OPTIONS)

type StoredCard = { cardUserKey: string; cardToken: string }

/** Deletes `card` from the sandbox when the current test ends, whether it passed or failed. */
function deleteAfterTest(card: StoredCard) {
	onTestFinished(async () => {
		await sandbox.cardStorage.delete({ cardUserKey: card.cardUserKey, cardToken: card.cardToken })
	})
}

// ═══════════════════════════════════════════════════════════════
//  Card Storage — full lifecycle (create → list → delete)
// ═══════════════════════════════════════════════════════════════

describe('cardStorage.create', () => {
	it('should register a card for a new user, list it, then delete it', async () => {
		// ── Create (new user) ────────────────────────────────
		const createRes = await sandbox.cardStorage.create({
			locale: 'tr',
			conversationId: randomId(),
			email: `test-${randomId()}@example.com`,
			card: buildCardStorageCard(),
		})

		// The test deletes the card itself; this only runs if it fails first
		onTestFailed(async () => {
			await sandbox.cardStorage
				.delete({ cardUserKey: createRes.cardUserKey, cardToken: createRes.cardToken })
				.catch(() => {})
		})

		expect(createRes.cardUserKey).toBeTruthy()
		expect(createRes.cardToken).toBeTruthy()
		expect(createRes.binNumber).toContain('552879')
		expect(createRes.lastFourDigits).toBe('0008')
		expect(createRes.cardType).toBeTruthy()
		expect(createRes.cardAssociation).toBe('MASTER_CARD')

		const { cardUserKey, cardToken } = createRes

		// ── List ─────────────────────────────────────────────
		const listRes = await sandbox.cardStorage.list({
			locale: 'tr',
			conversationId: randomId(),
			cardUserKey,
		})

		expect(listRes.cardUserKey).toBe(cardUserKey)
		expect(listRes.cardDetails.length).toBeGreaterThanOrEqual(1)

		const storedCard = listRes.cardDetails.find((c) => c.cardToken === cardToken)
		expect(storedCard).toBeDefined()
		expect(storedCard!.binNumber).toContain('552879')
		expect(storedCard!.lastFourDigits).toBe('0008')

		// ── Delete ───────────────────────────────────────────
		await expect(
			sandbox.cardStorage.delete({
				locale: 'tr',
				conversationId: randomId(),
				cardUserKey,
				cardToken,
			}),
		).resolves.toMatchObject({ status: 'success' })
	})

	it('should add a second card to an existing user', async () => {
		// Create first card (new user)
		const firstRes = await sandbox.cardStorage.create({
			locale: 'tr',
			conversationId: randomId(),
			email: `test-${randomId()}@example.com`,
			card: buildCardStorageCard(),
		})

		deleteAfterTest(firstRes)
		const { cardUserKey } = firstRes

		// Add a second card (existing user)
		const secondRes = await sandbox.cardStorage.create({
			locale: 'tr',
			conversationId: randomId(),
			cardUserKey,
			card: buildCardStorageCard({
				cardAlias: 'Second Card',
				cardNumber: '4543590000000006',
				expireYear: '2030',
				expireMonth: '01',
			}),
		})

		deleteAfterTest(secondRes)

		expect(secondRes.cardUserKey).toBe(cardUserKey)
		expect(secondRes.cardToken).toBeTruthy()
		expect(secondRes.cardToken).not.toBe(firstRes.cardToken)

		// List should show both cards
		const listRes = await sandbox.cardStorage.list({
			locale: 'tr',
			conversationId: randomId(),
			cardUserKey,
		})

		expect(listRes.cardDetails.length).toBeGreaterThanOrEqual(2)
	})

	it('should forward externalId on create', async () => {
		const externalId = `ext-${randomId()}`

		const res = await sandbox.cardStorage.create({
			locale: 'tr',
			conversationId: randomId(),
			email: `test-${randomId()}@example.com`,
			externalId,
			card: buildCardStorageCard(),
		})

		deleteAfterTest(res)

		expect(res.externalId).toBe(externalId)
	})
})

describe('cardStorage.list', () => {
	it('should fail to list with an invalid cardUserKey', async () => {
		const res = await expectApiError(
			sandbox.cardStorage.list({
				locale: 'tr',
				conversationId: randomId(),
				cardUserKey: 'invalid-key',
			}),
		)
		expect(res.errorCode).toBeTruthy()
	})
})

describe('cardStorage.delete', () => {
	it('should fail to delete with an invalid cardToken', async () => {
		// Create a card to get a valid cardUserKey
		const createRes = await sandbox.cardStorage.create({
			locale: 'tr',
			conversationId: randomId(),
			email: `test-${randomId()}@example.com`,
			card: buildCardStorageCard(),
		})
		deleteAfterTest(createRes)

		const deleteRes = await expectApiError(
			sandbox.cardStorage.delete({
				cardUserKey: createRes.cardUserKey,
				cardToken: 'invalid-token',
			}),
		)
		expect(deleteRes.errorCode).toBeTruthy()
	})
})
