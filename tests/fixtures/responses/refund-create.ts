// Recorded from the iyzico sandbox on 2026-12-16 by tests/integration/record-fixtures.test.ts.
// Do not edit by hand: run `pnpm fixtures:record` instead.
import type { RefundResponse, SuccessResponse } from '../../../src/index.js'

export default {
	status: 'success',
	locale: 'tr',
	systemTime: 1797456782065,
	paymentId: '39419094',
	paymentTransactionId: '41387191',
	price: 0.1,
	currency: 'TRY',
	authCode: '131671',
	hostReference: 'mock00001iyzihostrfn',
	refundHostReference: 'mock00001iyzihostrfn-02',
	retryable: false,
	signature: '45d63ee2ab1a6e1d45877b4318518646630b9d6a842f994a6e07778c93b6d86c',
} satisfies RefundResponse & SuccessResponse
