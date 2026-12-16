import type { HttpClient } from '../../core/http.js'
import { buildQueryString } from '../../lib/query-string.js'
import type { ResponseDataV2, ResponsePaginatedDataV2 } from '../../types/common/v2.js'
import type {
	SubscriptionCustomerCreateRequest,
	SubscriptionCustomerListParams,
	SubscriptionCustomerUpdateRequest,
} from '../../types/subscription/customer.js'
import type { SubscriptionCustomerData } from '../../types/subscription/index.js'

export class SubscriptionCustomerResource {
	constructor(private http: HttpClient) {}

	/**
	 * Create a subscription customer (subscriber) without starting a subscription.
	 *
	 * @remarks
	 * Use the returned `referenceCode` as `customerReferenceCode` in
	 * `iyzipay.subscription.initializeWithCustomer()`.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.subscription.customer.create({
	 *   name: 'Jane',
	 *   surname: 'Doe',
	 *   email: 'jane@example.com',
	 *   gsmNumber: '+905555555555',
	 *   identityNumber: '74300864791',
	 *   billingAddress: { contactName: 'Jane Doe', city: 'Istanbul', country: 'Turkey', address: 'Nidakule Göztepe' },
	 * })
	 * console.log(res.referenceCode)
	 * ```
	 *
	 * Not in iyzico's public docs: verified against the sandbox only.
	 */
	async create(request: SubscriptionCustomerCreateRequest): Promise<SubscriptionCustomerData> {
		const { data } = await this.http.post<ResponseDataV2<SubscriptionCustomerData>>(
			'/v2/subscription/customers',
			request,
		)
		return data
	}

	/**
	 * Delete a subscription customer.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.subscription.customer.delete('cust-ref-001')
	 * ```
	 *
	 * Not in iyzico's public docs: verified against the sandbox only.
	 */
	async delete(customerReferenceCode: string): Promise<void> {
		await this.http.post(`/v2/subscription/customers/delete/${customerReferenceCode}`)
	}

	/**
	 * Retrieve a subscription customer by reference code.
	 *
	 * @remarks
	 * Returns the full subscriber profile including name, contact details,
	 * and billing/shipping addresses. The `referenceCode` is the
	 * `customerReferenceCode` returned during subscription initialization.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.subscription.customer.retrieve('cust-ref-001')
	 * console.log(res.email) // subscriber email
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/abonelik/abonelik-entegrasyonu/abone-islemleri#get-v2-subscription-customers-customerreferencecode | Abone Detayı }
	 */
	async retrieve(customerReferenceCode: string): Promise<SubscriptionCustomerData> {
		const { data } = await this.http.get<ResponseDataV2<SubscriptionCustomerData>>(
			`/v2/subscription/customers/${customerReferenceCode}`,
		)
		return data
	}

	/**
	 * Update a subscription customer's information.
	 *
	 * @remarks
	 * Performs a partial update — only the fields included in the request body
	 * will be modified. Omitted fields remain unchanged.
	 *
	 * Common use cases include updating a customer's billing address after
	 * a move, or correcting contact information.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.subscription.customer.update('cust-ref-001', {
	 *   name: 'Jane',
	 *   billingAddress: {
	 *     address: 'Yeni Adres Sok. No:5',
	 *     contactName: 'Jane Doe',
	 *     city: 'Ankara',
	 *     country: 'Turkey',
	 *   },
	 * })
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/abonelik/abonelik-entegrasyonu/abone-islemleri#post-v2-subscription-customers-customerreferencecode | Abone Güncelleme }
	 */
	async update(
		customerReferenceCode: string,
		request: SubscriptionCustomerUpdateRequest,
	): Promise<SubscriptionCustomerData> {
		const { data } = await this.http.post<ResponseDataV2<SubscriptionCustomerData>>(
			`/v2/subscription/customers/${customerReferenceCode}`,
			request,
		)
		return data
	}

	/**
	 * List all subscription customers with pagination.
	 *
	 * @remarks
	 * Returns a paginated list of all subscribers in your iyzico account.
	 * Use `page` and `count` to navigate through results.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.subscription.customer.list({ page: 1, count: 10 })
	 * console.log(res.totalCount) // total subscribers
	 * res.items.forEach(c => console.log(c.email))
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/abonelik/abonelik-entegrasyonu/abone-islemleri#get-v2-subscription-customers | Abone Listeleme }
	 */
	async list(params?: SubscriptionCustomerListParams): Promise<ResponsePaginatedDataV2<SubscriptionCustomerData>> {
		const { data } = await this.http.get<ResponseDataV2<ResponsePaginatedDataV2<SubscriptionCustomerData>>>(
			`/v2/subscription/customers${buildQueryString(params)}`,
		)
		return data
	}
}
