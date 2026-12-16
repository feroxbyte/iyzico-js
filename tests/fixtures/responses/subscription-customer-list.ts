// Recorded from the iyzico sandbox on 2026-12-16 by tests/integration/record-fixtures.test.ts.
// Do not edit by hand: run `pnpm fixtures:record` instead.
import type { ResponseDataV2, ResponsePaginatedDataV2, SubscriptionCustomerData } from '../../../src/index.js'

export default {
	status: 'success',
	systemTime: 1797456783902,
	data: {
		totalCount: 12742,
		currentPage: 1,
		pageCount: 6371,
		items: [
			{
				referenceCode: 'a9e81bec-5c8e-42c9-a5e9-4c943edd3488',
				createdDate: 1797456783592,
				status: 'ACTIVE',
				name: 'John',
				surname: 'Doe',
				identityNumber: '74300864791',
				email: 'fixture1797456783421@email.com',
				gsmNumber: '+905555555555',
				contactEmail: 'fixture1797456783421@email.com',
				contactGsmNumber: '+905555555555',
				billingAddress: {
					address: 'Nidakule Goztepe',
					contactName: 'John Doe',
					district: null,
					city: 'Istanbul',
					country: 'Turkey',
				},
			},
			{
				referenceCode: '69c36e6a-3c7a-4c72-9578-ef9e74dad85d',
				createdDate: 1797456770495,
				status: 'ACTIVE',
				name: 'Jane',
				surname: 'Doe',
				identityNumber: '74300864791',
				email: 'sub1797456770290@email.com',
				gsmNumber: '+905555555555',
				contactEmail: 'sub1797456770290@email.com',
				contactGsmNumber: '+905555555555',
				billingAddress: {
					address: 'Nidakule Goztepe, Merdivenkoy Mah. Bora Sok. No:1',
					zipCode: '34732',
					contactName: 'John Doe',
					district: null,
					city: 'Istanbul',
					country: 'Turkey',
				},
			},
		],
	},
} satisfies ResponseDataV2<ResponsePaginatedDataV2<SubscriptionCustomerData>>
