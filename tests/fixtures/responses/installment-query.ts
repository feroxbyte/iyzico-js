// Recorded from the iyzico sandbox on 2026-12-16 by tests/integration/record-fixtures.test.ts.
// Do not edit by hand: run `pnpm fixtures:record` instead.
import type { InstallmentQueryResponse, SuccessResponse } from '../../../src/index.js'

export default {
	status: 'success',
	locale: 'tr',
	systemTime: 1797456782277,
	installmentDetails: [
		{
			binNumber: '552879',
			price: 100,
			cardType: 'CREDIT_CARD',
			cardAssociation: 'MASTER_CARD',
			cardFamilyName: 'Paraf',
			force3ds: 0,
			bankCode: 12,
			bankName: 'Halkbank',
			forceCvc: 0,
			commercial: 1,
			dccEnabled: 0,
			agricultureEnabled: 0,
			installmentPrices: [
				{
					installmentPrice: 100,
					totalPrice: 100,
					installmentNumber: 1,
				},
				{
					installmentPrice: 51.33,
					totalPrice: 102.66,
					installmentNumber: 2,
				},
				{
					installmentPrice: 34.11,
					totalPrice: 102.32,
					installmentNumber: 3,
				},
				{
					installmentPrice: 17.72,
					totalPrice: 106.29,
					installmentNumber: 6,
				},
				{
					installmentPrice: 12.05,
					totalPrice: 108.48,
					installmentNumber: 9,
				},
			],
		},
	],
} satisfies InstallmentQueryResponse & SuccessResponse
