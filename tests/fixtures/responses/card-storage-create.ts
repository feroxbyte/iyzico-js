// Recorded from the iyzico sandbox on 2026-12-16 by tests/integration/record-fixtures.test.ts.
// Do not edit by hand: run `pnpm fixtures:record` instead.
import type { CardCreateResponse, SuccessResponse } from '../../../src/index.js'

export default {
	status: 'success',
	locale: 'tr',
	systemTime: 1797456782355,
	conversationId: '1797456782316-i3z0oa',
	externalId: '1797456782316-q3l477',
	email: 'test@example.com',
	cardUserKey: '561adf98-e124-1fe4-a150-f496a9d5b171',
	cardToken: 'c524db87-2064-d4d9-c9e8-bf98fdf8e8ae',
	cardAlias: 'My Test Card',
	binNumber: '55287900',
	lastFourDigits: '0008',
	cardType: 'CREDIT_CARD',
	cardAssociation: 'MASTER_CARD',
	cardFamily: 'Paraf',
	cardBankCode: 12,
	cardBankName: 'Halkbank',
} satisfies CardCreateResponse & SuccessResponse
