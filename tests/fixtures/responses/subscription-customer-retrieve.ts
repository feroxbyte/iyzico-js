// Recorded from the iyzico sandbox on 2026-12-16 by tests/integration/record-fixtures.test.ts.
// Do not edit by hand: run `pnpm fixtures:record` instead.
import type { ResponseDataV2, SubscriptionCustomerData } from '../../../src/index.js'

export default {
	status: 'success',
	systemTime: 1797456783818,
	data: {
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
} satisfies ResponseDataV2<SubscriptionCustomerData>
