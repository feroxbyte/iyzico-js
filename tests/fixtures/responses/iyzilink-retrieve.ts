// Recorded from the iyzico sandbox on 2026-12-16 by tests/integration/record-fixtures.test.ts.
// Do not edit by hand: run `pnpm fixtures:record` instead.
import type { IyzilinkProduct, ResponseDataV2 } from '../../../src/index.js'

export default {
	status: 'success',
	systemTime: 1797456783010,
	data: {
		name: 'Test Widget 1797456782854-6tm3h5',
		conversationId: '1797456782854-uuijh4',
		description: 'Created by integration tests',
		price: 100,
		currencyId: 1,
		currencyCode: 'TRY',
		token: 'AANVZg',
		productType: 'IYZILINK',
		productStatus: 'ACTIVE',
		merchantId: 47818,
		url: 'https://sandbox.iyzi.link/AANVZg',
		imageUrl: 'https://sandbox-img.iyzi.link/AA/NVZg.jpg',
		addressIgnorable: true,
		soldCount: 0,
		installmentRequested: false,
		stockEnabled: false,
		stockCount: 0,
		presetPriceValues: [],
		flexibleLink: false,
		categoryType: 'UNKNOWN',
		quantitySaleEnabled: false,
		corporateSaleEnabled: false,
	},
} satisfies ResponseDataV2<IyzilinkProduct>
