// Recorded from the iyzico sandbox on 2026-12-16 by tests/integration/record-fixtures.test.ts.
// Do not edit by hand: run `pnpm fixtures:record` instead.
import type { BinCheckResponse, SuccessResponse } from '../../../src/index.js'

export default {
	binNumber: '552879',
	cardType: 'CREDIT_CARD',
	cardAssociation: 'MASTER_CARD',
	cardFamily: 'Paraf',
	bankName: 'Halkbank',
	bankCode: 12,
	commercial: 1,
	status: 'success',
	locale: 'tr',
	systemTime: 1797456782214,
} satisfies BinCheckResponse & SuccessResponse
