// Recorded from the iyzico sandbox on 2026-12-16 by tests/integration/record-fixtures.test.ts.
// Do not edit by hand: run `pnpm fixtures:record` instead.
import type { PricingPlanData, ResponseDataV2 } from '../../../src/index.js'

export default {
	status: 'success',
	systemTime: 1797456783385,
	data: {
		referenceCode: '0d345227-882d-449e-89bc-baf39c8250d6',
		createdDate: 1797456783381,
		name: 'Monthly',
		price: 10,
		paymentInterval: 'MONTHLY',
		paymentIntervalCount: 1,
		trialPeriodDays: 0,
		currencyCode: 'TRY',
		productReferenceCode: '7d5d2eaf-a1b0-4ba4-af66-7a1927a2d593',
		planPaymentType: 'RECURRING',
		status: 'ACTIVE',
	},
} satisfies ResponseDataV2<PricingPlanData>
