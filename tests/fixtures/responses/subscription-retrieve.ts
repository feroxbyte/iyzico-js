// Recorded from the iyzico sandbox on 2026-12-16 by tests/integration/record-fixtures.test.ts.
// Do not edit by hand: run `pnpm fixtures:record` instead.
import type { ResponseDataV2, SubscriptionDetailItem } from '../../../src/index.js'

export default {
	status: 'success',
	systemTime: 1797456783687,
	data: {
		referenceCode: 'b604086d-699d-44c2-bfc9-7f01c366d7d1',
		parentReferenceCode: '65f29369-55a2-49ad-9019-2c747f91be78',
		pricingPlanName: 'Monthly',
		pricingPlanReferenceCode: '0d345227-882d-449e-89bc-baf39c8250d6',
		productName: 'Fixture Product 1797456783231-t7xmiq',
		productReferenceCode: '7d5d2eaf-a1b0-4ba4-af66-7a1927a2d593',
		customerEmail: 'fixture1797456783421@email.com',
		customerGsmNumber: '+905555555555',
		customerReferenceCode: 'a9e81bec-5c8e-42c9-a5e9-4c943edd3488',
		subscriptionStatus: 'ACTIVE',
		trialDays: 0,
		createdDate: 1797456783593,
		startDate: 1797456783592,
		orders: [
			{
				referenceCode: '411a2cb2-c589-4834-a804-eab0e75a2db6',
				price: 10,
				currencyCode: 'TRY',
				startPeriod: 1800135183593,
				endPeriod: 1802813583593,
				orderStatus: 'WAITING',
				paymentAttempts: [],
			},
			{
				referenceCode: '0acac43e-935d-4cde-b44f-d7e5637ca8f5',
				price: 10,
				currencyCode: 'TRY',
				startPeriod: 1797456783593,
				endPeriod: 1800135183593,
				orderStatus: 'SUCCESS',
				paymentAttempts: [
					{
						conversationId: '916bbf15-b07b-4715-afe0-3af8c7108121',
						createdDate: 1797456783593,
						paymentId: 39419092,
						paymentStatus: 'SUCCESS',
					},
				],
			},
		],
	},
} satisfies ResponseDataV2<SubscriptionDetailItem>
