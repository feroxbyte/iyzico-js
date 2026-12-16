// Recorded from the iyzico sandbox on 2026-12-16 by tests/integration/record-fixtures.test.ts.
// Do not edit by hand: run `pnpm fixtures:record` instead.
import type { PayWithIyzicoInitializeResponse, SuccessResponse } from '../../../src/index.js'

export default {
	status: 'success',
	locale: 'tr',
	systemTime: 1797456780243,
	conversationId: '1797456780198-uztdn3',
	token: 'feaed290-2ca0-4eb0-b891-8a11bdebea4e',
	tokenExpireTime: 1800,
	payWithIyzicoPageUrl: 'https://sandbox-ode.iyzico.com/sdk?token=feaed290-2ca0-4eb0-b891-8a11bdebea4e&lang=tr',
	signature: '863f1827ca58ec9af88f008377b24f1f6040b43a787354c9a2512c914b0568df',
} satisfies PayWithIyzicoInitializeResponse & SuccessResponse
