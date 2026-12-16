// Recorded from the iyzico sandbox on 2026-12-16 by tests/integration/record-fixtures.test.ts.
// Do not edit by hand: run `pnpm fixtures:record` instead.
import type { ResponseDataV2, SubscriptionInitializeData } from '../../../src/index.js'

export default {
	status: 'success',
	systemTime: 1797456783609,
	data: {
		referenceCode: 'b604086d-699d-44c2-bfc9-7f01c366d7d1',
		parentReferenceCode: '65f29369-55a2-49ad-9019-2c747f91be78',
		pricingPlanReferenceCode: '0d345227-882d-449e-89bc-baf39c8250d6',
		customerReferenceCode: 'a9e81bec-5c8e-42c9-a5e9-4c943edd3488',
		subscriptionStatus: 'ACTIVE',
		trialDays: 0,
		createdDate: 1797456783593,
		startDate: 1797456783592,
	},
} satisfies ResponseDataV2<SubscriptionInitializeData>
