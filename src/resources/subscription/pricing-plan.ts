import type { HttpClient } from '../../core/http.js'
import { buildQueryString } from '../../lib/query-string.js'
import type { BaseRequest } from '../../types/common/api.js'
import type { ResponseDataV2, ResponsePaginatedDataV2 } from '../../types/common/v2.js'
import type { PricingPlanData } from '../../types/subscription/index.js'
import type {
	PricingPlanCreateRequest,
	PricingPlanListParams,
	PricingPlanUpdateRequest,
} from '../../types/subscription/pricing-plan.js'

export class SubscriptionPricingPlanResource {
	constructor(private http: HttpClient) {}

	/**
	 * Create a pricing plan for a subscription product.
	 *
	 * @remarks
	 * The plan is created under the specified product. Set `recurrenceCount` to
	 * limit billing cycles, or omit it for indefinite billing. Use `trialPeriodDays`
	 * to offer a free trial before the first charge.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.subscription.pricingPlan.create('prod-ref-001', {
	 *   name: 'Monthly Plan',
	 *   price: 49.99,
	 *   currencyCode: 'TRY',
	 *   paymentInterval: 'MONTHLY',
	 *   planPaymentType: 'RECURRING',
	 *   recurrenceCount: 12,
	 *   trialPeriodDays: 7,
	 * })
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/abonelik/abonelik-entegrasyonu/odeme-plani#post-v2-subscription-products-productreferencecode-pricing-plans | Ödeme Planı Oluşturma }
	 */
	async create(productReferenceCode: string, request: PricingPlanCreateRequest): Promise<PricingPlanData> {
		const { data } = await this.http.post<ResponseDataV2<PricingPlanData>>(
			`/v2/subscription/products/${productReferenceCode}/pricing-plans`,
			request,
		)
		return data
	}

	/**
	 * Update a pricing plan's name and/or trial period.
	 *
	 * @remarks
	 * Only `name` and `trialPeriodDays` can be modified after creation.
	 * Price, currency, interval, and recurrence count are immutable once set.
	 *
	 * @example
	 * ```ts
	 * await iyzipay.subscription.pricingPlan.update('plan-ref-001', {
	 *   name: 'Monthly Plan (Updated)',
	 *   trialPeriodDays: 14,
	 * })
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/abonelik/abonelik-entegrasyonu/odeme-plani#post-v2-subscription-pricing-plans-pricingplanreferencecode | Ödeme Planı Güncelleme }
	 */
	async update(pricingPlanReferenceCode: string, request: PricingPlanUpdateRequest): Promise<PricingPlanData> {
		const { data } = await this.http.post<ResponseDataV2<PricingPlanData>>(
			`/v2/subscription/pricing-plans/${pricingPlanReferenceCode}`,
			request,
		)
		return data
	}

	/**
	 * Retrieve a pricing plan by reference code.
	 *
	 * @remarks
	 * Returns the full plan details including price, interval, currency,
	 * recurrence count, and trial period.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.subscription.pricingPlan.retrieve('plan-ref-001')
	 * console.log(res.price, res.paymentInterval)
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/abonelik/abonelik-entegrasyonu/odeme-plani#get-v2-subscription-pricing-plans-pricingplanreferencecode | Ödeme Planı Detayı Alma }
	 */
	async retrieve(pricingPlanReferenceCode: string): Promise<PricingPlanData> {
		const { data } = await this.http.get<ResponseDataV2<PricingPlanData>>(
			`/v2/subscription/pricing-plans/${pricingPlanReferenceCode}`,
		)
		return data
	}

	/**
	 * List all pricing plans for a product with pagination.
	 *
	 * @remarks
	 * Returns a paginated list of pricing plans under the specified product.
	 * Use `page` and `count` to navigate through results.
	 *
	 * @example
	 * ```ts
	 * const res = await iyzipay.subscription.pricingPlan.list('prod-ref-001', {
	 *   page: 1,
	 *   count: 10,
	 * })
	 * res.items.forEach(plan => console.log(plan.name, plan.price))
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/abonelik/abonelik-entegrasyonu/odeme-plani#get-v2-subscription-products-productreferencecode-pricing-plans | Ödeme Planı Listeleme }
	 */
	async list(
		productReferenceCode: string,
		params?: PricingPlanListParams,
	): Promise<ResponsePaginatedDataV2<PricingPlanData>> {
		const { data } = await this.http.get<ResponseDataV2<ResponsePaginatedDataV2<PricingPlanData>>>(
			`/v2/subscription/products/${productReferenceCode}/pricing-plans${buildQueryString(params)}`,
		)
		return data
	}

	/**
	 * Delete a pricing plan.
	 *
	 * @remarks
	 * A pricing plan can only be deleted if it has **no active subscriptions**.
	 * Cancel all subscriptions linked to this plan before attempting deletion.
	 *
	 * Always sends a JSON body: iyzico's subscription service answers a body-less DELETE
	 * with HTTP 404 "System error" and deletes nothing.
	 *
	 * @example
	 * ```ts
	 * await iyzipay.subscription.pricingPlan.delete('plan-ref-001')
	 * ```
	 *
	 * @see {@link https://docs.iyzico.com/urunler/abonelik/abonelik-entegrasyonu/odeme-plani#delete-v2-subscription-pricing-plans-pricingplanreferencecode | Ödeme Planı Silme }
	 */
	async delete(pricingPlanReferenceCode: string, request: BaseRequest = {}): Promise<void> {
		await this.http.delete(`/v2/subscription/pricing-plans/${pricingPlanReferenceCode}`, request)
	}
}
